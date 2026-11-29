import { Resolver } from 'node:dns/promises'
import { BlockList, isIPv4 } from 'node:net'

const resolver = new Resolver({ timeout: 2000, tries: 2 })

export const privateAddresses = new BlockList()
privateAddresses.addSubnet('10.0.0.0', 8)
privateAddresses.addSubnet('100.64.0.0', 10)
privateAddresses.addSubnet('127.0.0.0', 8)
privateAddresses.addSubnet('169.254.0.0', 16)
privateAddresses.addSubnet('172.16.0.0', 12)
privateAddresses.addSubnet('192.168.0.0', 16)

export async function serverAddress() {
  const node = await firstServerAddress()
  if (node && !privateAddresses.check(node)) {
    return node
  }
  const { hostname } = new URL(useRuntimeConfig().public.siteUrl)
  const site = isIPv4(hostname) ? hostname : (await resolver.resolve4(hostname).catch(() => []))[0]
  return site && !privateAddresses.check(site) ? site : node ?? site
}

export async function checkDns(hostname: string, address?: string) {
  const [addresses, ipv6] = await Promise.all([
    resolver.resolve4(hostname).catch(() => []),
    resolver.resolve6(hostname).catch(() => [])
  ])
  const status: 'ok' | 'missing' | 'mismatch' = !addresses.length
    ? 'missing'
    : addresses.every(resolved => resolved === address) ? 'ok' : 'mismatch'
  return { status, addresses, ipv6: ipv6.length > 0 }
}
