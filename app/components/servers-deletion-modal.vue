<script setup lang="ts">
const props = defineProps<{
  server: { name: string }
}>()

const emit = defineEmits<{ close: [boolean] }>()

const command = 'sudo /usr/local/bin/k3s-agent-uninstall.sh'
const toast = useToast()
const removed = ref(false)
const { loading, withLoading } = useLoading()

async function onRemove() {
  try {
    await withLoading(() => $fetch(`/api/servers/${props.server.name}`, { method: 'DELETE' }))
    removed.value = true
  } catch (e) {
    toast.add({ title: (e as { data?: { message?: string } }).data?.message ?? 'Removing the server failed. Try again.', color: 'error' })
  }
}
</script>

<template>
  <UModal
    :title="removed ? 'Server removed' : `Remove ${server.name}?`"
    :description="removed ? 'Run this command on the server to uninstall what Harblet installed.' : 'Its services restart on the other servers. Join commands that are still valid stop working.'"
    :close="{ onClick: () => emit('close', removed) }"
  >
    <template
      v-if="removed"
      #body
    >
      <CopyField
        label="Uninstall command"
        :value="command"
      />
    </template>

    <template #footer>
      <UButton
        v-if="removed"
        label="Done"
        @click="emit('close', true)"
      />
      <template v-else>
        <UButton
          label="Cancel"
          color="neutral"
          variant="ghost"
          @click="emit('close', false)"
        />
        <UButton
          label="Remove server"
          color="error"
          :loading="loading"
          @click="onRemove"
        />
      </template>
    </template>
  </UModal>
</template>
