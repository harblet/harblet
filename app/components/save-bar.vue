<script setup lang="ts">
defineProps<{
  form: string
  description?: string
  loading?: boolean
}>()

defineEmits<{ discard: [] }>()
</script>

<template>
  <div class="sticky bottom-4 z-10 flex items-center justify-between gap-4 rounded-lg border border-default bg-elevated px-4 py-2.5 shadow-xl">
    <p class="text-sm text-muted">
      <span class="font-medium text-highlighted">Unsaved changes.</span>
      {{ description }}
    </p>

    <div class="flex shrink-0 items-center gap-2">
      <!-- Keeps the focus in the field: leaving it would show its error and move the bar away under the click. -->
      <UButton
        label="Discard"
        color="neutral"
        variant="ghost"
        size="sm"
        :disabled="loading"
        @mousedown.prevent
        @click="$emit('discard')"
      />
      <UButton
        type="submit"
        :form="form"
        label="Save"
        size="sm"
        :loading="loading"
      />
    </div>
  </div>
</template>
