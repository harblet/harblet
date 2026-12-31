<script setup lang="ts">
defineProps<{
  label?: string
  description?: string
  name?: string
  help?: string
}>()
</script>

<template>
  <UFormField
    v-if="name"
    :label="label"
    :description="description"
    :name="name"
    :help="help"
    orientation="horizontal"
    class="min-h-14 flex-col items-stretch px-4 py-3 sm:flex-row sm:items-center sm:gap-6"
    :ui="{ wrapper: 'min-w-0 flex-1', label: 'font-normal', container: 'w-full shrink-0 sm:w-80' }"
  >
    <slot />
  </UFormField>

  <div
    v-else
    class="flex min-h-14 flex-col justify-between gap-2 px-4 py-3 text-sm sm:flex-row sm:items-center sm:gap-6"
  >
    <div class="min-w-0 flex-1">
      <div v-if="label">
        {{ label }}
      </div>
      <div
        v-if="description"
        class="text-muted"
      >
        {{ description }}
      </div>
    </div>

    <div class="flex min-w-0 items-center gap-2">
      <slot />
    </div>
  </div>
</template>
