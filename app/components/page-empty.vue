<script setup lang="ts">
defineProps<{
  icon: string
  title: string
  description: string
  docs?: string
}>()
</script>

<template>
  <section class="flex flex-col items-center gap-2 rounded-lg border border-dashed border-accented px-6 py-12 text-center">
    <UIcon
      :name="icon"
      class="size-6 text-dimmed"
    />
    <h2 class="font-medium text-highlighted">
      {{ title }}
    </h2>
    <p class="max-w-md text-sm text-muted">
      {{ description }}
    </p>

    <div
      v-if="$slots.default || docs"
      class="mt-2 flex items-center gap-4 text-sm"
    >
      <slot />
      <DocsLink
        v-if="docs"
        :to="docs"
      />
    </div>
  </section>
</template>
