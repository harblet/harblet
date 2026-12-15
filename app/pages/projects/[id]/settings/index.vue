<script setup lang="ts">
import { LazyProjectsDeletionModal } from '#components'

const router = useRouter()
const id = computed(() => router.currentRoute.value.params.id as string)
const overlay = useOverlay()
const deletionModal = overlay.create(LazyProjectsDeletionModal)
const { data: project } = await useFetch(`/api/projects/${id.value}`, { key: `project-${id.value}` })
</script>

<template>
  <DangerZone
    action="Delete project"
    description="Deletes the project and all of its services, including their data. This can't be undone."
    @click="project && deletionModal.open({ project })"
  />
</template>
