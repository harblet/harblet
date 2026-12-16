<script setup lang="ts">
import { LazyProjectsCreationModal } from '#components'

useHead({ title: 'Overview' })

const { user } = useUserSession()
const isAdmin = user.value?.role === 'admin'
const overlay = useOverlay()
const creationModal = overlay.create(LazyProjectsCreationModal)
const { data: overviewData, error, refresh } = await useFetch('/api/overview')
const { data: projectsData, error: projectsError, refresh: refreshProjects } = await useFetch('/api/projects')
const failure = error.value ?? projectsError.value

if (failure) {
  throw createError({ statusCode: failure.statusCode, statusMessage: failure.data?.message ?? 'Loading the overview failed.', fatal: true })
}

const overview = computed<typeof overviewData.value>(previous => overviewData.value ?? previous)
const projects = computed<typeof projectsData.value>(previous => projectsData.value ?? previous)

const { data: servers, error: serversError, refresh: refreshServers } = useLazyFetch('/api/servers', { key: 'overview-servers', server: false, immediate: isAdmin })

type Server = NonNullable<typeof servers.value>[number]

onMounted(() => {
  const timer = setInterval(() => {
    refresh({ dedupe: 'defer' })
    refreshProjects({ dedupe: 'defer' })
    if (isAdmin) {
      refreshServers({ dedupe: 'defer' })
    }
  }, 5000)
  onBeforeUnmount(() => clearInterval(timer))
})

function usage({ cpu, memory }: Server) {
  return [{ label: 'CPU', ...cpu }, { label: 'Memory', ...memory }]
    .map(({ label, used, total }) => ({ label, percent: used !== null ? used / total * 100 : undefined }))
}
</script>

<template>
  <PageFrame title="Overview">
    <PageEmpty
      v-if="!projects?.length"
      icon="i-lucide-boxes"
      title="No projects yet"
      description="Create a project to start deploying services."
      docs="/docs/deploy/projects-and-services"
    >
      <UButton
        label="New project"
        icon="i-lucide-plus"
        @click="creationModal.open()"
      />
    </PageEmpty>

    <div
      v-else
      class="flex flex-col gap-8 xl:flex-row xl:items-start"
    >
      <PageGroup
        title="Recent deployments"
        :empty="overview?.deployments.length ? undefined : 'No deployments yet.'"
        class="min-w-0 flex-1"
      >
        <NuxtLink
          v-for="deployment in overview?.deployments"
          :key="deployment.id"
          :to="`/projects/${deployment.service.project.id}/services/${deployment.service.id}`"
          class="flex min-h-16 items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-elevated"
        >
          <div class="min-w-0 flex-1 overflow-hidden">
            <div class="truncate font-medium text-highlighted">
              <template v-if="deploymentTitle(deployment)">
                {{ deploymentTitle(deployment) }}
              </template>
              <NuxtTime
                v-else
                :datetime="deployment.createdAt"
                locale="en-US"
                date-style="medium"
                time-style="short"
              />
            </div>

            <div class="-ms-4 flex flex-wrap items-baseline text-xs text-muted sm:flex-nowrap *:whitespace-nowrap *:before:inline-block *:before:w-4 *:before:shrink-0 *:before:text-center *:before:text-dimmed *:before:content-['·']">
              <span class="flex min-w-0 items-center">
                <UIcon
                  :name="serviceIcon(deployment.service.type)"
                  class="me-1.5 size-3.5 shrink-0"
                />
                <span class="truncate"><span class="font-medium text-default">{{ deployment.service.name }}</span> in {{ deployment.service.project.name }}</span>
              </span>
              <span
                v-if="deployment.commitSha"
                class="shrink-0 font-mono"
              >{{ deployment.commitSha.slice(0, 7) }}</span>
              <span
                v-if="deployment.user"
                class="shrink-0"
              >{{ deployment.user.name }}</span>
              <span
                v-else-if="deployment.trigger !== 'user'"
                class="shrink-0"
              >{{ deploymentTriggerName(deployment.trigger) }}</span>
              <span
                v-if="deployment.startedAt && deployment.finishedAt"
                class="shrink-0"
              >{{ formatDuration(deployment.startedAt, deployment.finishedAt) }}</span>
              <NuxtTime
                :datetime="deployment.createdAt"
                locale="en-US"
                relative
                class="shrink-0"
              />
            </div>
          </div>

          <StatusPill v-bind="deploymentStatusBadge(deployment.status)" />
          <UIcon
            name="i-lucide-chevron-right"
            class="size-4 shrink-0 text-dimmed"
          />
        </NuxtLink>
      </PageGroup>

      <aside class="flex w-full shrink-0 flex-col gap-8 xl:w-80">
        <UAlert
          v-if="serversError"
          color="neutral"
          variant="subtle"
          icon="i-lucide-info"
          title="Loading the servers failed"
          :description="serversError.data?.message"
        />

        <PageGroup
          v-else-if="servers"
          title="Servers"
        >
          <template #action>
            <ULink
              to="/servers/metrics"
              class="inline-flex items-center gap-1 text-sm"
            >
              Metrics
              <UIcon
                name="i-lucide-arrow-right"
                class="size-3.5"
              />
            </ULink>
          </template>

          <PageListRow
            v-for="server in servers"
            :key="server.name"
            :name="server.name"
            :status="serverStatus(server)"
          >
            <template
              v-if="server.ready"
              #line
            >
              <div
                v-for="metric in usage(server)"
                :key="metric.label"
                class="min-w-0 flex-1 text-xs"
              >
                <div class="flex justify-between gap-2">
                  <span>{{ metric.label }}</span>
                  <span class="tabular-nums">{{ metric.percent !== undefined ? formatPercent(metric.percent) : '–' }}</span>
                </div>
                <UProgress
                  v-if="metric.percent !== undefined"
                  :model-value="Math.min(metric.percent, 100)"
                  size="2xs"
                  class="mt-1"
                />
              </div>
            </template>
          </PageListRow>
        </PageGroup>

        <PageGroup title="Projects">
          <NuxtLink
            v-for="project in projects"
            :key="project.id"
            :to="`/projects/${project.id}`"
            class="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-elevated"
          >
            <UIcon
              name="i-lucide-box"
              class="size-4 shrink-0 text-muted"
            />
            <span class="min-w-0 flex-1 truncate font-medium text-highlighted">{{ project.name }}</span>
            <span class="shrink-0 text-xs text-muted">{{ serviceCount(project.services.length) }}</span>
          </NuxtLink>
        </PageGroup>
      </aside>
    </div>
  </PageFrame>
</template>
