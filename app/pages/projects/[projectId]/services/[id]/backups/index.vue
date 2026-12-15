<script setup lang="ts">
const router = useRouter()
const id = computed(() => router.currentRoute.value.params.id as string)
const { data: service } = await useFetch(`/api/services/${id.value}`, { key: `service-${id.value}` })
</script>

<template>
  <div class="flex flex-col gap-6">
    <BackupsPanel
      :api="`/api/services/${id}`"
      title="Backups"
      :type="service?.type"
    />
  </div>
</template>
