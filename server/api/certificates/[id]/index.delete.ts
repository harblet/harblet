import { eq } from 'drizzle-orm'
import { certificateParamsSchema } from '#shared/schemas/certificate'
import { certificates } from '../../../database/schema'

export default defineEventHandler(async (event) => {
  const result = await getValidatedRouterParams(event, certificateParamsSchema.safeParse)
  if (!result.success) {
    throw validationError(result.error)
  }

  const stored = await db.query.certificates.findMany({ columns: { id: true, hostnames: true, expiresAt: true, managed: true } })
  const certificate = stored.find(({ id, managed }) => id === result.data.id && !managed)
  if (!certificate) {
    throw createError({ statusCode: 404, message: 'Certificate not found.' })
  }

  const others = stored.filter(other => other !== certificate)
  const unsecured = (await usedHostnames()).filter(hostname => matchCertificate(stored, hostname) === certificate && !matchCertificate(others, hostname))
  await Promise.all(unsecured.map(hostname => requestCertificate(hostname).catch((error) => {
    throw error.statusCode === 409
      ? createError({ statusCode: 409, message: `The certificate wasn't deleted, because ${hostname} still needs it. ${error.message}` })
      : error
  })))

  await db.transaction(async (tx) => {
    await tx.delete(certificates).where(eq(certificates.id, certificate.id))
    await syncCertificateDomains(tx, certificate.hostnames)
  })

  setResponseStatus(event, 204)
})
