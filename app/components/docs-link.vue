<script setup lang="ts">
defineProps<{ to: string }>()
</script>

<template>
  <ULink
    :to="`https://harblet.com${to}`"
    target="_blank"
    class="inline-flex items-center gap-0.5 whitespace-nowrap text-primary hover:text-primary hover:underline"
  >
    Read the docs
    <UIcon
      name="i-lucide-arrow-up-right"
      class="size-3.5"
    />
  </ULink>
</template>
