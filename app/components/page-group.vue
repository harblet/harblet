<script setup lang="ts">
defineProps<{
  title: string
  description?: string
  docs?: string
  danger?: boolean
}>()
</script>

<template>
  <section>
    <div class="mb-2.5 flex min-h-7 items-end justify-between gap-4 px-1">
      <div>
        <h2 class="text-sm font-medium text-highlighted">
          {{ title }}
        </h2>
        <p
          v-if="description || docs"
          class="mt-0.5 text-sm text-muted"
        >
          {{ description }}
          <DocsLink
            v-if="docs"
            :to="docs"
          />
        </p>
      </div>

      <div
        v-if="$slots.action"
        class="flex shrink-0 items-center"
      >
        <slot name="action" />
      </div>
    </div>

    <div
      class="divide-y divide-default overflow-hidden rounded-lg border bg-elevated/50"
      :class="danger ? 'border-error/40' : 'border-default'"
    >
      <slot />
    </div>
  </section>
</template>
