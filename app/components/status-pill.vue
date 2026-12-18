<script setup lang="ts">
import type { Status } from '~/utils/status'

defineProps<Status & { plain?: boolean }>()

const dots: Record<Status['color'], string> = {
  success: 'bg-success',
  error: 'bg-error',
  info: 'bg-info',
  warning: 'bg-warning',
  neutral: 'bg-neutral-400 dark:bg-neutral-500'
}
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center gap-1.5 text-xs whitespace-nowrap text-default"
    :class="{ 'rounded-full border border-default bg-default px-2 py-0.5 font-medium': !plain }"
  >
    <span class="relative flex size-2">
      <span
        v-if="busy"
        class="absolute inline-flex size-full animate-ping rounded-full opacity-75"
        :class="dots[color]"
      />
      <span
        class="relative inline-flex size-2 rounded-full"
        :class="dots[color]"
      />
    </span>
    {{ label }}
  </span>
</template>
