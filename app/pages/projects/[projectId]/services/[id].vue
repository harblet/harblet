<script setup lang="ts">
import { databaseEngines, isDatabase } from '#shared/schemas/service'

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

const { data: deployments, refresh: refreshDeployments } = await useFetch(`/api/services/${id.value}/deployments`, { key: `deployments-${id.value}` })
const { data: domains } = await useFetch(`/api/services/${id.value}/domains`, { key: `domains-${id.value}` })
const { data: instances, refresh: refreshInstances } = useLazyFetch(`/api/services/${id.value}/instances`, { key: `instances-${id.value}`, server: false })

onMounted(() => {
  const timer = setInterval(() => {
    refreshDeployments({ dedupe: 'defer' })
    refreshInstances({ dedupe: 'defer' })
  }, 5000)
  onBeforeUnmount(() => clearInterval(timer))
})

useHead({ title: () => service.value?.name })

const base = computed(() => `/projects/${projectId.value}/services/${id.value}`)

const path = computed(() => [
  { label: 'Projects', to: '/projects' },
  { label: service.value?.project.name, to: `/projects/${projectId.value}` }
])

const status = computed(() => service.value && deployments.value && serviceStatus(service.value, deployments.value[0], instances.value))

const source = computed(() => {
  const value = service.value
  if (value?.type === 'git') {
    return { icon: 'i-lucide-git-branch', label: value.repository?.replace('https://', ''), branch: value.branch }
  }
  return value && { icon: isDatabase(value.type) ? databaseEngines[value.type].icon : 'i-lucide-container', label: value.image }
})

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
      await navigateTo(base.value)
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
    <template
      v-if="status"
      #badge
    >
      <StatusPill v-bind="status" />
    </template>

    <template #meta>
      <span
        v-if="source"
        class="flex min-w-0 items-center gap-1.5"
      >
        <UIcon
          :name="source.icon"
          class="size-4 shrink-0"
        />
        <span class="truncate">{{ source.label }}</span>
        <span
          v-if="source.branch"
          class="truncate font-mono text-xs"
        >{{ source.branch }}</span>
      </span>

      <span
        v-if="domains?.[0]"
        class="flex min-w-0 items-center gap-1.5"
      >
        <ULink
          :to="`https://${domains[0].hostname}`"
          target="_blank"
          class="flex min-w-0 items-center gap-1 text-default hover:underline"
        >
          <span class="truncate">{{ domains[0].hostname }}</span>
          <UIcon
            name="i-lucide-arrow-up-right"
            class="size-3.5 shrink-0"
          />
        </ULink>
        <NuxtLink
          v-if="domains.length > 1"
          :to="`${base}/domains`"
          class="hover:text-default"
        >
          +{{ domains.length - 1 }}
        </NuxtLink>
      </span>
    </template>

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
