import type { BadgeProps } from '@nuxt/ui'

export function certificateBadge(certificate: { issuer: string } | null): BadgeProps {
  return certificate
    ? { label: `${certificate.issuer} certificate`, icon: 'i-lucide-shield-check', color: 'neutral' }
    : { label: 'No certificate', icon: 'i-lucide-shield-alert', color: 'error' }
}
