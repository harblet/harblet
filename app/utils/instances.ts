import type { BadgeProps } from '@nuxt/ui'
import type { LogInstance } from '#shared/types/logs'

const startingReasons = ['ContainerCreating', 'PodInitializing']

export function instanceBadge({ state, reason, previous }: LogInstance): BadgeProps {
  if (state === 'running') {
    return { label: 'Running', color: 'success' }
  }
  if (state === 'terminated' || previous) {
    return { label: 'Crashed', color: 'error' }
  }
  if (reason && !startingReasons.includes(reason)) {
    return { label: reason, color: 'error' }
  }
  return { label: 'Starting', color: 'info', icon: 'i-lucide-loader-circle', ui: { leadingIcon: 'animate-spin' } }
}

export function instanceLabel({ server, pod }: Pick<LogInstance, 'server' | 'pod'>) {
  return `${server ?? 'Waiting for a server'} · ${pod.slice(pod.lastIndexOf('-') + 1)}`
}
