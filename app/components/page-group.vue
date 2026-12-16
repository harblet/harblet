<script setup lang="ts">
defineProps<{
  title?: string
  description?: string
  docs?: string
  danger?: boolean
  empty?: string
  bare?: boolean
}>()
</script>

<template>
  <section>
    <div
      v-if="title"
      class="mb-2.5 flex min-h-7 items-end justify-between gap-4 px-1"
    >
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

    <p
      v-if="empty"
      class="rounded-lg border border-dashed border-default px-4 py-6 text-center text-sm text-muted"
    >
      {{ empty }}
    </p>

    <slot v-else-if="bare" />

    <div
      v-else
      class="divide-y divide-default overflow-hidden rounded-lg border bg-elevated/50"
      :class="danger ? 'border-error/40' : 'border-default'"
    >
      <slot />
    </div>
  </section>
</template>
