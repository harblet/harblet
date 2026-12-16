<script setup lang="ts">
import type { SelectMenuItem } from '@nuxt/ui'
import { PageGroupRow, UFormField } from '#components'

defineProps<{ row?: boolean }>()

const repository = defineModel<string>('repository', { required: true })
const gitConnectionId = defineModel<string | null | undefined>('gitConnectionId', { required: true })
const branch = defineModel<string>('branch', { required: true })

type Repository = { label: string, icon: string, url: string, defaultBranch?: string, connectionId: string }

const { data: connections, status } = useFetch('/api/repositories', { key: 'repositories', lazy: true, server: false })
const manual = ref(!!repository.value && !gitConnectionId.value)

const loading = computed(() => status.value === 'idle' || status.value === 'pending')
const connected = computed(() => !!connections.value?.length)
const picking = computed(() => !manual.value && (loading.value || connected.value))

const items = computed<SelectMenuItem[][]>(() => connections.value?.map(connection => [
  { type: 'label', label: `${connection.provider === 'gitlab' ? 'GitLab' : 'GitHub'} · ${connection.owner}` },
  ...connection.error ? [{ label: connection.error, icon: 'i-lucide-triangle-alert', disabled: true }] : [],
  ...connection.repositories.map((item): Repository => ({
    label: item.fullName,
    icon: item.private ? 'i-lucide-lock' : 'i-lucide-book-marked',
    url: item.url,
    defaultBranch: item.defaultBranch,
    connectionId: connection.id
  }))
]) ?? [])

const selected = computed(() => items.value.flat().find(item => typeof item === 'object' && item.connectionId === gitConnectionId.value && item.url === repository.value))

const help = computed(() => {
  if (picking.value) {
    return
  }
  return connections.value?.length === 0
    ? 'For a private repository, an admin connects GitHub or GitLab in Settings → Git first.'
    : 'A repository entered as a URL has to be public.'
})

const toggleButton = computed(() => ({
  label: picking.value ? 'Use a public URL' : 'Choose a repository',
  color: 'neutral' as const,
  variant: 'link' as const,
  size: 'xs' as const,
  class: 'p-0',
  onClick: toggle
}))

watch([repository, gitConnectionId], ([url, connectionId]) => {
  if (url) {
    manual.value = !connectionId
  }
})

function select(item: Repository) {
  repository.value = item.url
  gitConnectionId.value = item.connectionId
  branch.value = item.defaultBranch ?? branch.value
}

function toggle() {
  manual.value = !manual.value
  gitConnectionId.value = null
  if (!manual.value) {
    repository.value = ''
  }
}
</script>

<template>
  <component
    :is="row ? PageGroupRow : UFormField"
    label="Repository"
    name="repository"
    v-bind="row ? { description: help } : { help }"
  >
    <template
      v-if="connected && !row"
      #hint
    >
      <UButton v-bind="toggleButton" />
    </template>

    <USelectMenu
      v-if="picking"
      :model-value="selected"
      :items="items"
      :loading="loading"
      :placeholder="repository ? repository.replace('https://', '') : 'Choose a repository'"
      class="w-full"
      @update:model-value="select($event as Repository)"
    />
    <UInput
      v-else
      v-model="repository"
      placeholder="https://github.com/owner/repository"
      class="w-full"
      :ui="{ base: 'font-mono' }"
    />

    <UButton
      v-if="connected && row"
      v-bind="toggleButton"
    />
  </component>
</template>
