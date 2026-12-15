<script setup lang="ts">
import { LazyServersCreationModal, LazyServersDeletionModal } from '#components'

useHead({ title: 'Servers' })

const toast = useToast()
const overlay = useOverlay()
const creationModal = overlay.create(LazyServersCreationModal)
const deletionModal = overlay.create(LazyServersDeletionModal)
const { loading, withLoading } = useLoading()
const { data, error, refresh } = await useFetch('/api/servers')

if (error.value) {
  throw createError({ statusCode: error.value.statusCode, statusMessage: error.value.data?.message ?? 'Loading servers failed.', fatal: true })
}

const servers = ref(data.value)
watch(data, (value) => {
  if (value) {
    servers.value = value
  }
})

type Server = NonNullable<typeof servers.value>[number]

const upgradeErrors = computed(() => [...new Set(servers.value?.flatMap(server => server.upgrade?.error ?? []))])

onMounted(() => {
  const timer = setInterval(() => refresh({ dedupe: 'defer' }), 5000)
  onBeforeUnmount(() => clearInterval(timer))
})

async function addServer() {
  try {
    const { token } = await withLoading(() => $fetch('/api/servers/join-tokens', { method: 'POST' }))
    creationModal.open({ token })
  } catch (e) {
    toast.add({ title: (e as { data?: { message?: string } }).data?.message ?? 'Creating the join command failed. Try again.', color: 'error' })
  }
}

async function removeServer(server: Server) {
  if (await deletionModal.open({ server }).result) {
    await refresh()
  }
}
</script>

<template>
  <PageFrame
    title="Servers"
    :tabs="serversTabs"
  >
    <UAlert
      v-for="upgradeError in upgradeErrors"
      :key="upgradeError"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      title="The k3s upgrade is stuck"
      :description="upgradeError"
    />

    <PageGroup title="Servers">
      <template #action>
        <UButton
          label="Add server"
          icon="i-lucide-plus"
          color="neutral"
          variant="outline"
          size="sm"
          :loading="loading"
          @click="addServer"
        />
      </template>

      <PageListRow
        v-for="server in servers"
        :key="server.name"
        :name="server.name"
        icon="i-lucide-server"
        :tag="server.first ? 'First server' : undefined"
        :status="serverStatus(server)"
        :actions="server.first ? [] : [{ label: 'Remove server', icon: 'i-lucide-trash-2', onSelect: () => removeServer(server) }]"
      >
        <span>{{ server.os }}</span>
        <span class="font-mono text-xs">{{ server.address }}</span>
      </PageListRow>
    </PageGroup>
  </PageFrame>
</template>
