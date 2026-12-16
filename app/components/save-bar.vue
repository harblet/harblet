<script setup lang="ts">
defineProps<{
  form: string
  description?: string
  loading?: boolean
  deploy?: boolean
}>()

defineEmits<{ discard: [] }>()

const deploying = ref(false)
</script>

<template>
  <div class="sticky bottom-4 z-10 flex flex-col justify-between gap-x-4 gap-y-2 rounded-lg border border-default bg-elevated px-4 py-2.5 shadow-xl sm:flex-row sm:items-center">
    <p class="text-sm text-muted">
      <span class="font-medium text-highlighted">Unsaved changes.</span>
      {{ description }}
    </p>

    <div class="flex shrink-0 items-center justify-end gap-2">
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
        :color="deploy ? 'neutral' : 'primary'"
        :variant="deploy ? 'outline' : 'solid'"
        size="sm"
        :loading="loading && !deploying"
        :disabled="loading"
        @click="deploying = false"
      />
      <UButton
        v-if="deploy"
        type="submit"
        :form="form"
        value="deploy"
        label="Save and deploy"
        size="sm"
        :loading="loading && deploying"
        :disabled="loading"
        @click="deploying = true"
      />
    </div>
  </div>
</template>
