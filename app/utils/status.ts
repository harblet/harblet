export type Status = {
  label: string
  color: 'success' | 'error' | 'info' | 'warning' | 'neutral'
  busy?: boolean
}

export function expiryStatus(expiresAt: string): Status | undefined {
  const days = (new Date(expiresAt).getTime() - Date.now()) / 86_400_000
  if (days < 0) {
    return { label: 'Expired', color: 'error' }
  }
  if (days < 30) {
    return { label: 'Expires soon', color: 'warning' }
  }
}
