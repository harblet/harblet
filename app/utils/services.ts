import type { LogInstance } from '#shared/types/logs'
import type { Status } from './status'

export const serviceTypes = [
  { label: 'Web service', description: 'Takes requests and can have domains.', value: 'web' },
  { label: 'Worker', description: 'Runs in the background without taking requests.', value: 'worker' }
]

export function serviceStatus(service: { deployedInstances: number }, newest?: { status: string }, instances?: LogInstance[]): Status | undefined {
  if (!newest || isActiveDeployment(newest.status)) {
    return deploymentStatusBadge(newest?.status)
  }
  if (!instances) {
    return
  }
  const running = instances.filter(instance => instance.state === 'running').length
  if (running >= service.deployedInstances) {
    return { label: 'Running', color: 'success' }
  }
  const stopped = instances.find(instance => instance.state !== 'running')
  if (stopped) {
    return instanceBadge(stopped)
  }
  return running ? { label: 'Starting', color: 'info', busy: true } : { label: 'Not running', color: 'error' }
}
