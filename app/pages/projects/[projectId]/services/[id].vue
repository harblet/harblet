<script setup lang="ts">
import { isDatabase } from '#shared/schemas/service'

const router = useRouter()
const projectId = computed(() => router.currentRoute.value.params.projectId as string)
const id = computed(() => router.currentRoute.value.params.id as string)
const { data: service, error } = await useFetch(`/api/services/${id.value}`, { key: `service-${id.value}` })

if (error.value) {
  throw createError({ statusCode: error.value.statusCode, statusMessage: error.value.data?.message, fatal: true })
}
if (service.value?.projectId !== projectId.value) {
  throw createError({ statusCode: 404, statusMessage: 'Service not found.', fatal: true })
}

useHead({ title: () => service.value?.name })

const base = computed(() => `/projects/${projectId.value}/services/${id.value}`)

const path = computed(() => [
  { label: 'Projects', to: '/projects' },
  { label: service.value?.project.name, to: `/projects/${projectId.value}` }
])

const tabs = computed(() => [
  { label: 'Overview', to: base.value, exact: true },
  { label: 'Deployments', to: `${base.value}/deployments` },
  { label: 'Logs', to: `${base.value}/logs` },
  { label: 'Metrics', to: `${base.value}/metrics` },
  ...(service.value && isDatabase(service.value.type)
    ? [{ label: 'Backups', to: `${base.value}/backups` }]
    : [
        { label: 'Environment variables', to: `${base.value}/variables` },
        { label: 'Domains', to: `${base.value}/domains` },
        { label: 'Volumes', to: `${base.value}/volumes` }
      ]),
  { label: 'Settings', to: `${base.value}/settings` }
])

const toast = useToast()
const { loading, withLoading } = useLoading()

async function onDeploy() {
  try {
    await withLoading(async () => {
      await $fetch(`/api/services/${id.value}/deployments`, { method: 'POST' })
      await refreshNuxtData(`deployments-${id.value}`)
      await navigateTo(`${base.value}/deployments`)
    })
  } catch (e) {
    toast.add({ title: (e as { data?: { message?: string } }).data?.message ?? 'Deploying failed. Try again.', color: 'error' })
  }
}
</script>

<template>
  <PageFrame
    :title="service?.name"
    :path="path"
    :tabs="tabs"
  >
    <template #action>
      <UButton
        label="Deploy"
        icon="i-lucide-cloud-upload"
        :loading="loading"
        @click="onDeploy"
      />
    </template>

    <NuxtPage />
  </PageFrame>
</template>
