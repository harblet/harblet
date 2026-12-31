import type { Status } from './status'

export function dnsStatus({ status, ipv6 }: { status: 'ok' | 'missing' | 'mismatch', ipv6: boolean }): Status {
  if (status === 'missing') {
    return { label: 'No DNS record', color: 'error' }
  }
  if (status === 'mismatch') {
    return { label: 'DNS points elsewhere', color: 'warning' }
  }
  return ipv6 ? { label: 'Remove AAAA record', color: 'warning' } : { label: 'DNS set', color: 'neutral' }
}

export const noCertificate: Status = { label: 'No certificate', color: 'error' }

export const gettingCertificate: Status = { label: 'Getting certificate', color: 'info', busy: true }
