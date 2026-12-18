<script setup lang="ts">
const router = useRouter()
const id = computed(() => router.currentRoute.value.params.id as string)
const { data: project, error } = await useFetch(`/api/projects/${id.value}`, { key: `project-${id.value}` })
const { data, error: servicesError } = await useFetch(`/api/projects/${id.value}/services`, { key: `services-${id.value}` })
const failure = error.value ?? servicesError.value

if (failure) {
  throw createError({ statusCode: failure.statusCode, statusMessage: failure.data?.message, fatal: true })
}

const services = computed<typeof data.value>(previous => data.value ?? previous)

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
    <template
      v-if="project && services"
      #meta
    >
      <span class="flex items-center gap-1.5">
        <span>{{ serviceCount(services.length) }}</span>
        <span class="text-dimmed">·</span>
        <span>
          Created
          <NuxtTime
            :datetime="project.createdAt"
            locale="en-US"
            date-style="medium"
          />
        </span>
      </span>
    </template>

    <NuxtPage />
  </PageFrame>
</template>
