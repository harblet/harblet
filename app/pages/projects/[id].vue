<script setup lang="ts">
const router = useRouter()
const id = computed(() => router.currentRoute.value.params.id as string)
const { data: project, error } = await useFetch(`/api/projects/${id.value}`, { key: `project-${id.value}` })

if (error.value) {
  throw createError({ statusCode: error.value.statusCode, statusMessage: error.value.data?.message, fatal: true })
}

useHead({ title: () => project.value?.name })

const tabs = computed(() => [
  { label: 'Services', to: `/projects/${id.value}`, exact: true },
  { label: 'Settings', to: `/projects/${id.value}/settings` }
])
</script>

<template>
  <PageFrame
    :title="project?.name"
    :path="[{ label: 'Projects', to: '/projects' }]"
    :tabs="tabs"
  >
    <NuxtPage />
  </PageFrame>
</template>
