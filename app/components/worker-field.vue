<script setup lang="ts">
const worker = defineModel<boolean | undefined>({ required: true })
</script>

<template>
  <UFormField
    label="Type"
    name="worker"
  >
    <URadioGroup
      :model-value="worker ? 'worker' : 'web'"
      :items="serviceTypes"
      variant="card"
      orientation="horizontal"
      :ui="{ item: 'flex-1' }"
      @update:model-value="worker = $event === 'worker'"
    />
  </UFormField>
</template>
