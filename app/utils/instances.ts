import type { LogInstance } from '#shared/types/logs'
import type { Status } from './status'

const startingReasons = ['ContainerCreating', 'PodInitializing']

export function instanceBadge({ state, reason, previous, outOfMemory }: LogInstance): Status {
  if (state === 'running') {
    return { label: 'Running', color: 'success' }
  }
  if (state === 'terminated' || previous) {
    return { label: outOfMemory ? 'Out of memory' : 'Crashed', color: 'error' }
  }
  if (reason && !startingReasons.includes(reason)) {
    return { label: reason, color: 'error' }
  }
  return { label: 'Starting', color: 'info', busy: true }
}

export function instanceRestarts({ restarts, state, outOfMemory }: LogInstance) {
  const cause = state === 'running' && outOfMemory ? restarts === 1 ? ', out of memory' : ', last one out of memory' : ''
  return `${restarts} ${restarts === 1 ? 'restart' : 'restarts'}${cause}`
}

export function instanceLabel({ server, pod }: Pick<LogInstance, 'server' | 'pod'>) {
  return `${server ?? 'Waiting for a server'} · ${pod.slice(pod.lastIndexOf('-') + 1)}`
}
