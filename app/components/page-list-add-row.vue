<script setup lang="ts">
defineProps<{
  name: string
  action: string
  help?: string
  loading?: boolean
}>()
</script>

<template>
  <div class="flex items-start gap-2 px-4 py-3">
    <UFormField
      :name="name"
      :help="help"
      class="flex-1"
    >
      <slot />
    </UFormField>

    <UButton
      type="submit"
      :label="action"
      color="neutral"
      variant="outline"
      :loading="loading"
    />
  </div>
</template>
