import type { UserProps } from '@nuxt/ui'
import type { Status } from './status'

const statuses: Record<string, Status> = {
  queued: { label: 'Queued', color: 'neutral' },
  building: { label: 'Building', color: 'info', busy: true },
  deploying: { label: 'Deploying', color: 'info', busy: true },
  succeeded: { label: 'Deployed', color: 'success' },
  failed: { label: 'Failed', color: 'error' },
  cancelled: { label: 'Cancelled', color: 'neutral' }
}

export function deploymentStatusBadge(status?: string): Status {
  return (status && statuses[status]) || { label: 'Not deployed', color: 'neutral' }
}

export function isActiveDeployment(status: string) {
  return ['queued', 'building', 'deploying'].includes(status)
}

export function deploymentTitle({ commitSha, commitMessage, image }: { commitSha: string | null, commitMessage: string | null, image: string | null }) {
  return commitSha ? commitMessage : image
}

export function deploymentVersion({ commitSha, imageDigest }: { commitSha: string | null, imageDigest: string | null }) {
  return commitSha ? commitSha.slice(0, 7) : imageDigest?.replace('sha256:', '').slice(0, 12)
}

const triggers: Record<string, UserProps> = {
  hook: { name: 'Deploy hook', avatar: { icon: 'i-lucide-webhook' } },
  push: { name: 'Push', avatar: { icon: 'i-lucide-git-commit-horizontal' } },
  rollback: { name: 'Rollback', avatar: { icon: 'i-lucide-undo-2' } }
}

export function deploymentTriggerUser(trigger: string) {
  return triggers[trigger]
}

export function formatDuration(from: string | Date, to: string | Date) {
  const seconds = Math.max(0, Math.round((new Date(to).getTime() - new Date(from).getTime()) / 1000))
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}
