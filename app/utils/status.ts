export type Status = {
  label: string
  color: 'success' | 'error' | 'info' | 'warning' | 'neutral'
  busy?: boolean
}
