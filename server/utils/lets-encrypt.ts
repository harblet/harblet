import { randomUUID } from 'node:crypto'
import { axios, Client, crypto } from 'acme-client'
import { and, arrayContains, eq, lt, sql } from 'drizzle-orm'
import { Agent, fetch } from 'undici'
import { certificates, settings } from '../database/schema'

type StoredCertificate = Pick<typeof certificates.$inferSelect, 'id' | 'hostnames' | 'expiresAt' | 'createdAt' | 'managed'>

interface CertificateRequest {
  issuing?: boolean
  waiting?: boolean
  error?: string
  failedAt?: number
}

interface IngressList {
  items: { metadata: { labels: Record<string, string> }, spec: { rules: { host?: string }[] } }[]
}

const logger = useLogger('utils:lets-encrypt')

const retryInterval = 60 * 60 * 1000
const storedColumns = { id: true, hostnames: true, expiresAt: true, createdAt: true, managed: true } as const

const requests = new Map<string, CertificateRequest>()
const running = new Map<string, Promise<void>>()
const probe = randomUUID()
const challenges = new Map<string, string>([[probe, probe]])
const insecure = new Agent({ connect: { rejectUnauthorized: false } })

// By default acme-client waits as long as a rate limit asks before it retries, which can be days, and never times out.
Object.assign(axios.defaults, { timeout: 30_000, acmeSettings: { retryMaxAttempts: 0 } })

export function challengeResponse(token: string) {
  return challenges.get(token)
}

function isDue(certificate?: StoredCertificate) {
  if (!certificate) {
    return true
  }
  const { managed, createdAt, expiresAt } = certificate
  return managed
    ? expiresAt.getTime() - Date.now() < (expiresAt.getTime() - createdAt.getTime()) / 3
    : expiresSoon(certificate)
}

export function certificateState<T extends StoredCertificate>(certificates: T[], hostname: string) {
  const certificate = matchCertificate(certificates, hostname)
  const request = isDue(certificate) ? requests.get(hostname) : undefined
  return {
    certificate,
    issuing: !!request?.issuing,
    error: request?.waiting && !certificate ? null : request?.error ?? null
  }
}

async function reachesItself(hostname: string) {
  try {
    const response = await fetch(`https://${hostname}/.well-known/acme-challenge/${probe}`, {
      dispatcher: insecure,
      redirect: 'manual',
      signal: AbortSignal.timeout(5000)
    })
    return await response.text() === probe
  } catch {
    return false
  }
}

async function findObstacle(hostname: string): Promise<CertificateRequest | undefined> {
  const address = await serverAddress()
  const { status, addresses, ipv6 } = await checkDns(hostname, address)
  const target = address ?? 'this server'
  if (addresses.some(resolved => privateAddresses.check(resolved))) {
    return { error: 'This domain points to a private address, which Let\'s Encrypt can\'t reach. Upload a certificate for it.' }
  }
  if (status === 'missing') {
    return { waiting: true, error: `${hostname} has no DNS A record. Point it at ${target} first.` }
  }
  if (status === 'ok' && ipv6) {
    return { waiting: true, error: `${hostname} has an AAAA record. Remove it first.` }
  }
  if (status === 'mismatch' && !await reachesItself(hostname)) {
    return { waiting: true, error: `${hostname} doesn't point at ${target}. Change its DNS A record first.` }
  }
}

async function accountKey() {
  const stored = await db.query.settings.findFirst({ columns: { acmeAccountKey: true } })
  if (stored?.acmeAccountKey) {
    return stored.acmeAccountKey
  }
  const acmeAccountKey = String(await crypto.createPrivateEcdsaKey())
  const [saved] = await db.insert(settings)
    .values({ acmeAccountKey })
    .onConflictDoUpdate({ target: settings.id, set: { acmeAccountKey: sql`coalesce(${settings.acmeAccountKey}, excluded.acme_account_key)` } })
    .returning({ acmeAccountKey: settings.acmeAccountKey })
  return saved!.acmeAccountKey!
}

async function issueCertificate(hostname: string) {
  const client = new Client({
    directoryUrl: useRuntimeConfig().acmeUrl,
    accountKey: await accountKey(),
    backoffAttempts: 20,
    backoffMin: 1000,
    backoffMax: 5000
  })
  const [privateKey, csr] = await crypto.createCsr({ altNames: [hostname] }, await crypto.createPrivateEcdsaKey())
  const certificate = await client.auto({
    csr,
    termsOfServiceAgreed: true,
    skipChallengeVerification: true,
    challengePriority: ['http-01'],
    challengeCreateFn: async (_, { token }, keyAuthorization) => challenges.set(token, keyAuthorization),
    challengeRemoveFn: async (_, { token }) => challenges.delete(token)
  })
  const values = parsedCertificateSchema.parse({ certificate, privateKey: String(privateKey) })
  await db.transaction(async (tx) => {
    await tx.delete(certificates).where(and(eq(certificates.managed, true), arrayContains(certificates.hostnames, [hostname])))
    await tx.insert(certificates).values({ ...values, managed: true })
  })
}

async function obtainCertificate(hostname: string) {
  const obstacle = await findObstacle(hostname)
  if (obstacle) {
    requests.set(hostname, obstacle)
    throw createError({ statusCode: 409, message: obstacle.error })
  }

  requests.set(hostname, { issuing: true })
  try {
    await issueCertificate(hostname)
  } catch (e) {
    logger.error(e)
    const error = e instanceof TypeError
      ? 'Let\'s Encrypt couldn\'t be reached.'
      : `Let's Encrypt didn't issue a certificate: ${(e as Error).message}`
    requests.set(hostname, { error, failedAt: Date.now() })
    throw createError({ statusCode: 409, message: error })
  }
  requests.delete(hostname)
  await db.transaction(tx => syncCertificateDomains(tx, [hostname])).catch(error => logger.error(error))
}

export function requestCertificate(hostname: string) {
  const current = running.get(hostname)
  if (current) {
    return current
  }
  const request = obtainCertificate(hostname).finally(() => running.delete(hostname))
  running.set(hostname, request)
  return request
}

async function tryCertificate(hostname: string) {
  await requestCertificate(hostname).catch((error) => {
    if (error.statusCode !== 409) {
      logger.error(error)
    }
  })
}

export async function requestDueCertificate(hostname: string) {
  const stored = await db.query.certificates.findMany({ columns: storedColumns })
  if (isDue(matchCertificate(stored, hostname))) {
    await tryCertificate(hostname)
  }
}

export async function usedHostnames() {
  const domains = await db.query.domains.findMany({ columns: { hostname: true } })
  const siteHostname = siteDomain()
  return [...domains.map(domain => domain.hostname), ...(siteHostname ? [siteHostname] : [])]
}

async function applyChangedCertificates(stored: StoredCertificate[], hostnames: string[]) {
  const labelSelector = 'app.kubernetes.io/managed-by=harblet'
  const { items } = await kubeFetch<IngressList>(`/apis/networking.k8s.io/v1/ingresses?${new URLSearchParams({ labelSelector })}`)
  const applied = new Map(items.map(({ metadata, spec }) => [spec.rules[0]?.host, metadata.labels['harblet.com/certificate']]))
  const changed = hostnames.filter(hostname => applied.get(hostname) !== matchCertificate(stored, hostname)?.id)
  if (changed.length) {
    await db.transaction(tx => syncCertificateDomains(tx, changed))
  }
}

async function checkCertificates() {
  await db.delete(certificates).where(and(eq(certificates.managed, true), lt(certificates.expiresAt, new Date())))
  const stored = await db.query.certificates.findMany({ columns: storedColumns })
  const hostnames = await usedHostnames()
  await applyChangedCertificates(stored, hostnames).catch(error => logger.error(error))
  await Promise.all(hostnames
    .filter(hostname => isDue(matchCertificate(stored, hostname)) && (requests.get(hostname)?.failedAt ?? 0) < Date.now() - retryInterval)
    .map(tryCertificate))
}

export function scheduleCertificates() {
  const check = () => checkCertificates().catch(error => logger.error(error))
  check()
  setInterval(check, 60_000)
}
