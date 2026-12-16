<script setup lang="ts">
defineProps<{
  label: string
  value: string
  masked?: string
}>()

const { copy } = useCopy()
const shown = ref(false)
</script>

<template>
  <UInput
    :model-value="shown || !masked ? value : masked"
    readonly
    :aria-label="label"
    class="w-full"
    :ui="{ base: ['font-mono text-xs', masked && 'pe-16'], trailing: 'pe-1' }"
  >
    <template #trailing>
      <UButton
        v-if="masked"
        :icon="shown ? 'i-lucide-eye-off' : 'i-lucide-eye'"
        color="neutral"
        variant="link"
        size="sm"
        :aria-label="shown ? `Hide ${label}` : `Show ${label}`"
        @click="shown = !shown"
      />
      <UButton
        icon="i-lucide-copy"
        color="neutral"
        variant="link"
        size="sm"
        :aria-label="`Copy ${label}`"
        @click="copy(value)"
      />
    </template>
  </UInput>
</template>
