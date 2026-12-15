<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { Status } from '~/utils/status'
import { LazyGitConnectionsDeletionModal, LazyGithubConnectionsCreationModal, LazyGitlabConnectionsCreationModal, LazyGitlabConnectionsTokenModal } from '#components'

useHead({ title: 'Git' })

const router = useRouter()
const toast = useToast()
const overlay = useOverlay()
const githubCreationModal = overlay.create(LazyGithubConnectionsCreationModal)
const gitlabCreationModal = overlay.create(LazyGitlabConnectionsCreationModal)
const tokenModal = overlay.create(LazyGitlabConnectionsTokenModal)
const deletionModal = overlay.create(LazyGitConnectionsDeletionModal)
const { data: connections, error, refresh } = await useFetch('/api/git-connections')

if (error.value) {
  throw createError({ statusCode: error.value.statusCode, statusMessage: error.value.data?.message ?? 'Loading Git connections failed.', fatal: true })
}

type Connection = NonNullable<typeof connections.value>[number]

onMounted(() => {
  const message = router.currentRoute.value.query.error
  if (typeof message === 'string') {
    toast.add({ title: message, color: 'error' })
    router.replace({ query: {} })
  }
})

function connectGitHub() {
  githubCreationModal.open()
}

async function connectGitLab() {
  if (await gitlabCreationModal.open().result) {
    await refresh()
  }
}

async function replaceToken(connection: Connection) {
  if (await tokenModal.open({ connection }).result) {
    await refresh()
  }
}

async function removeConnection(connection: Connection) {
  if (await deletionModal.open({ connection }).result) {
    await refresh()
  }
}

function status(connection: Connection): Status | undefined {
  if (connection.error) {
    return { label: 'Unreachable', color: 'error' }
  }
  if (connection.provider === 'gitlab') {
    if (!connection.token) {
      return { label: 'Expired or revoked', color: 'error' }
    }
    return connection.token.expiresAt ? expiryStatus(connection.token.expiresAt) : undefined
  }
  if (!connection.installation) {
    return { label: 'Not installed', color: 'warning' }
  }
  return connection.installation.suspended ? { label: 'Suspended', color: 'warning' } : undefined
}

function needsToken(connection: Connection) {
  return connection.provider === 'gitlab' && (connection.token === null || !!(connection.token?.expiresAt && expiryStatus(connection.token.expiresAt)))
}

function actions(connection: Connection): DropdownMenuItem[] {
  const remove: DropdownMenuItem = { label: 'Remove connection', icon: 'i-lucide-trash-2', color: 'error', onSelect: () => removeConnection(connection) }
  if (connection.provider === 'gitlab') {
    return needsToken(connection) ? [remove] : [{ label: 'Replace token', icon: 'i-lucide-key-round', onSelect: () => replaceToken(connection) }, remove]
  }
  return connection.installation ? [{ label: 'Choose repositories', icon: 'i-lucide-list-checks', to: connection.installation.url }, remove] : [remove]
}

const items: DropdownMenuItem[] = [
  { label: 'GitHub', icon: 'i-lucide-github', onSelect: connectGitHub },
  { label: 'GitLab', icon: 'i-lucide-gitlab', onSelect: connectGitLab }
]
</script>

<template>
  <PageFrame
    title="Settings"
    :tabs="settingsTabs"
  >
    <PageGroup
      v-if="connections?.length"
      title="Git connections"
    >
      <template #action>
        <UDropdownMenu
          :items="items"
          :content="{ align: 'end' }"
        >
          <UButton
            label="Connect"
            icon="i-lucide-plus"
            color="neutral"
            variant="outline"
            size="sm"
          />
        </UDropdownMenu>
      </template>

      <PageListRow
        v-for="connection in connections"
        :key="connection.id"
        :name="connection.name"
        :to="connection.provider === 'gitlab' ? connection.url : connection.appUrl"
        :icon="connection.provider === 'gitlab' ? 'i-lucide-gitlab' : 'i-lucide-github'"
        :status="status(connection)"
        :error="connection.error"
        menu
        :actions="actions(connection)"
      >
        <span>{{ connection.owner }}</span>
        <span>{{ usedBy(connection.serviceCount, 'service') }}</span>

        <template #aside>
          <template v-if="connection.provider === 'gitlab'">
            <template v-if="connection.token?.expiresAt">
              Expires <NuxtTime
                :datetime="connection.token.expiresAt"
                locale="en-US"
                date-style="medium"
                time-zone="UTC"
              />
            </template>
            <template v-else-if="connection.token">
              Doesn't expire
            </template>
          </template>
          <template v-else-if="connection.installation && !connection.installation.suspended">
            {{ connection.installation.repositorySelection === 'all' ? 'All repositories' : 'Selected repositories' }}
          </template>
        </template>

        <template #button>
          <UButton
            v-if="needsToken(connection)"
            label="Replace token"
            color="neutral"
            variant="outline"
            size="sm"
            @click="replaceToken(connection)"
          />
          <UButton
            v-else-if="connection.provider === 'github' && connection.installation === null"
            label="Install"
            :to="connection.installUrl"
            color="neutral"
            variant="outline"
            size="sm"
          />
        </template>
      </PageListRow>
    </PageGroup>

    <PageEmpty
      v-else
      icon="i-lucide-git-branch"
      title="No Git connections yet"
      description="Connect GitHub or GitLab to deploy private repositories."
      docs="/docs/deploy/git-repositories"
    >
      <UDropdownMenu :items="items">
        <UButton
          label="Connect"
          icon="i-lucide-plus"
        />
      </UDropdownMenu>
    </PageEmpty>
  </PageFrame>
</template>
