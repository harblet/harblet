<script setup lang="ts">
defineProps<{
  action: string
  description: string
}>()

defineEmits<{ click: [] }>()
</script>

<template>
  <PageGroup
    title="Danger zone"
    danger
  >
    <PageGroupRow
      :label="action"
      :description="description"
    >
      <UButton
        :label="action"
        color="error"
        variant="outline"
        size="sm"
        @click="$emit('click')"
      />
    </PageGroupRow>
  </PageGroup>
</template>
