<script setup lang="ts">
const props = defineProps<{
  token: string
}>()

const emit = defineEmits<{ close: [] }>()

const { siteUrl } = useRuntimeConfig().public
const command = `curl -fsSL ${new URL(`/api/join-scripts/${props.token}`, siteUrl).href} | sudo sh`
</script>

<template>
  <UModal
    title="Add server"
    description="Run this command within 24 hours on a fresh Ubuntu server that reaches the others on TCP 6443 and UDP 51820."
    :close="{ onClick: () => emit('close') }"
  >
    <template #body>
      <CopyField
        label="Join command"
        :value="command"
      />
    </template>

    <template #footer>
      <UButton
        label="Done"
        @click="emit('close')"
      />
    </template>
  </UModal>
</template>
