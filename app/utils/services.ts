import type { LogInstance } from '#shared/types/logs'
import type { Status } from './status'

export function serviceStatus(service: { instances: number }, newest?: { status: string }, instances?: LogInstance[]): Status | undefined {
  if (!newest || ['queued', 'building', 'deploying'].includes(newest.status)) {
    return deploymentStatusBadge(newest?.status)
  }
  if (!instances) {
    return
  }
  const running = instances.filter(instance => instance.state === 'running').length
  if (running >= service.instances) {
    return { label: 'Running', color: 'success' }
  }
  const stopped = instances.find(instance => instance.state !== 'running')
  if (stopped) {
    return instanceBadge(stopped)
  }
  return running ? { label: 'Starting', color: 'info', busy: true } : { label: 'Not running', color: 'error' }
}
