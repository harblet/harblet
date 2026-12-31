<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import { backupSchedules } from '#shared/schemas/backup'
import { databaseEngines, databaseUrl, isDatabase } from '#shared/schemas/service'

const router = useRouter()
const projectId = computed(() => router.currentRoute.value.params.projectId as string)
const id = computed(() => router.currentRoute.value.params.id as string)
const base = computed(() => `/projects/${projectId.value}/services/${id.value}`)
const toast = useToast()
const { data: service } = await useFetch(`/api/services/${id.value}`, { key: `service-${id.value}` })
const { data: deployments, error, refresh } = await useFetch(`/api/services/${id.value}/deployments`, { key: `deployments-${id.value}` })

if (error.value) {
  throw createError({ statusCode: error.value.statusCode, statusMessage: error.value.data?.message, fatal: true })
}

const database = computed(() => !!service.value && isDatabase(service.value.type))
const web = computed(() => !!service.value && !database.value && !service.value.worker)
const { data: domains, refresh: refreshDomains } = await useFetch(`/api/services/${id.value}/domains`, { key: `domains-${id.value}`, immediate: web.value })
const { data: backupSettings } = await useFetch(`/api/services/${id.value}/backup-settings`, { key: `backup-settings-/api/services/${id.value}`, immediate: database.value })
const { data: backups, refresh: refreshBackups } = await useFetch(`/api/services/${id.value}/backups`, { key: `backups-/api/services/${id.value}`, immediate: database.value })
const { data: instances, error: instancesError } = useLazyFetch(`/api/services/${id.value}/instances`, { key: `instances-${id.value}`, server: false })
const { data: metrics, refresh: refreshMetrics } = useLazyFetch(`/api/services/${id.value}/metrics`, { key: `usage-${id.value}`, query: { range: '30m' }, server: false })

type Deployment = NonNullable<typeof deployments.value>[number]

onMounted(() => {
  const timer = setInterval(() => {
    refreshMetrics({ dedupe: 'defer' })
    if (database.value) {
      refreshBackups({ dedupe: 'defer' })
    }
    if (web.value && !domains.value?.every(domain => domain.certificate)) {
      refreshDomains({ dedupe: 'defer' })
    }
  }, 5000)
  onBeforeUnmount(() => clearInterval(timer))
})

watch(() => !!deployments.value?.some(deployment => isActiveDeployment(deployment.status)), (value, _, onCleanup) => {
  if (!value || import.meta.server) {
    return
  }
  const timer = setInterval(() => refresh({ dedupe: 'defer' }), 1000)
  onCleanup(() => clearInterval(timer))
}, { immediate: true })

const undeployed = computed(() => deployments.value?.length === 0)
const live = computed(() => deployments.value?.find(deployment => deployment.status === 'succeeded'))

const showAll = ref(false)
const visible = computed(() => showAll.value ? deployments.value : deployments.value?.slice(0, 8))

const openId = ref<string>()
const newestId = computed<string | undefined>(previous => deployments.value?.[0]?.id ?? previous)

watch(newestId, () => {
  const newest = deployments.value?.[0]
  if (newest && (isActiveDeployment(newest.status) || newest.status === 'failed')) {
    openId.value = newest.id
  }
}, { immediate: true })

function toggle(deploymentId: string) {
  openId.value = openId.value === deploymentId ? undefined : deploymentId
}

async function runAction(deploymentId: string, action: 'redeploy' | 'cancel', failure: string) {
  try {
    await $fetch(`/api/deployments/${deploymentId}/${action}`, { method: 'POST' })
    await refresh()
  } catch (e) {
    toast.add({ title: (e as { data?: { message?: string } }).data?.message ?? failure, color: 'error' })
  }
}

function actions(deployment: Deployment): DropdownMenuItem[] {
  if (['queued', 'building'].includes(deployment.status)) {
    return [{ label: 'Cancel', icon: 'i-lucide-circle-x', onSelect: () => runAction(deployment.id, 'cancel', 'Cancelling failed. Try again.') }]
  }
  if (deployment.imageDigest && !isActiveDeployment(deployment.status)) {
    return [{ label: 'Redeploy', icon: 'i-lucide-rotate-ccw', onSelect: () => runAction(deployment.id, 'redeploy', 'Redeploying failed. Try again.') }]
  }
  return []
}

const internalAddress = computed(() => web.value && live.value?.port ? `${service.value!.hostname}:${live.value.port}` : undefined)

const instancesRunning = computed(() => {
  const total = service.value?.deployedInstances ?? 1
  return total > 1 ? `${instances.value?.filter(instance => instance.state === 'running').length ?? 0} of ${total} instances running` : undefined
})

const usage = computed(() => {
  const current = metrics.value?.current
  return [
    { label: 'CPU', text: current ? `${formatPercent(current.cpu)} of ${formatCores(current.cores)} cores` : '–' },
    { label: 'Memory', text: current ? formatBytes(current.memory) : '–' },
    { label: 'Network', text: current ? `${formatRate(current.networkIn) ?? '–'} in, ${formatRate(current.networkOut) ?? '–'} out` : '–' }
  ]
})

const connection = computed<{ label: string, value: string, masked?: string }[] | undefined>(() => {
  const value = service.value
  if (!value || !isDatabase(value.type)) {
    return
  }
  const type = value.type
  const { port } = databaseEngines[type]
  const url = (password: string) => databaseUrl(type, value, password)
  const masked = '••••••••••••'
  return [
    { label: 'Host', value: value.hostname },
    { label: 'Port', value: String(port) },
    { label: 'Database', value: value.databaseName! },
    { label: 'Username', value: value.databaseUser! },
    { label: 'Password', value: value.databasePassword!, masked },
    { label: 'Connection URL', value: url(value.databasePassword!), masked: url(masked) }
  ]
})
</script>

<template>
  <div class="flex flex-col gap-8 xl:flex-row xl:items-start">
    <div class="flex min-w-0 flex-1 flex-col gap-8">
      <PageGroup
        v-if="connection"
        title="Connection"
        description="Only services in this project can connect: other projects and the internet can't reach the database."
      >
        <PageGroupRow
          v-for="field in connection"
          :key="field.label"
          :label="field.label"
        >
          <CopyField
            v-bind="field"
            class="sm:w-96"
          />
        </PageGroupRow>
      </PageGroup>

      <PageEmpty
        v-if="undeployed"
        icon="i-lucide-cloud-upload"
        title="Not deployed yet"
        :description="database ? 'The connection details above stay the same, so you can add them to your services before you click Deploy.' : 'Set up what the service needs first, such as environment variables, domains and volumes, then click Deploy.'"
      />

      <PageGroup
        v-else-if="deployments"
        title="Deployments"
        :description="live ? undefined : 'No deployment has succeeded yet.'"
      >
        <div
          v-for="deployment in visible"
          :key="deployment.id"
          :class="{ 'bg-elevated shadow-[inset_2px_0_0_var(--ui-primary)]': deployment.id === live?.id }"
        >
          <PageListRow
            :name="deploymentTitle(deployment) || 'this deployment'"
            :status="deploymentStatusBadge(deployment.status)"
            :actions="actions(deployment)"
            wrap
            class="cursor-pointer"
            @click="toggle(deployment.id)"
          >
            <template
              v-if="!deploymentTitle(deployment)"
              #name
            >
              <NuxtTime
                :datetime="deployment.createdAt"
                locale="en-US"
                date-style="medium"
                time-style="short"
              />
            </template>

            <span
              v-if="deploymentVersion(deployment)"
              class="font-mono text-xs"
            >{{ deploymentVersion(deployment) }}</span>
            <span v-if="deployment.user">{{ deployment.user.name }}</span>
            <span v-else-if="deployment.trigger !== 'user'">{{ deploymentTriggerName(deployment.trigger) }}</span>
            <NuxtTime
              v-if="deploymentTitle(deployment)"
              :datetime="deployment.createdAt"
              locale="en-US"
              date-style="medium"
              time-style="short"
            />
            <span v-if="deployment.startedAt && deployment.finishedAt">{{ formatDuration(deployment.startedAt, deployment.finishedAt) }}</span>

            <template
              v-if="deployment.id === live?.id"
              #aside
            >
              <StatusPill
                label="Current"
                color="info"
              />
            </template>

            <template #end>
              <UButton
                icon="i-lucide-chevron-down"
                color="neutral"
                variant="ghost"
                size="sm"
                :aria-label="openId === deployment.id ? 'Hide details' : 'Show details'"
                :aria-expanded="openId === deployment.id"
                :ui="{ leadingIcon: openId === deployment.id ? 'rotate-180 transition-transform' : 'transition-transform' }"
              />
            </template>
          </PageListRow>

          <DeploymentDetails
            v-if="openId === deployment.id"
            :id="deployment.id"
            :error="deployment.error"
            class="border-t border-default"
          />
        </div>

        <UButton
          v-if="!showAll && deployments.length > 8"
          :label="`Show all ${deployments.length} deployments`"
          color="neutral"
          variant="link"
          class="w-full px-4 py-3 font-normal"
          @click="showAll = true"
        />
      </PageGroup>
    </div>

    <aside
      v-if="!undeployed"
      class="flex w-full shrink-0 flex-col gap-8 xl:w-80"
    >
      <UAlert
        v-if="instancesError"
        color="neutral"
        variant="subtle"
        icon="i-lucide-info"
        title="Loading the instances failed"
        :description="instancesError.data?.message"
      />

      <template v-if="service && !database">
        <PageGroup
          title="Addresses"
          :empty="service.worker ? 'A worker takes no requests, so it has no addresses.' : undefined"
        >
          <PageListRow
            v-for="domain in domains"
            :key="domain.id"
            :name="domain.hostname"
            :to="`https://${domain.hostname}`"
            :status="domain.certificate ? undefined : domain.issuing ? gettingCertificate : noCertificate"
          />

          <p
            v-if="!domains?.length"
            class="px-4 py-3 text-sm text-muted"
          >
            No domain yet, so the internet can't reach this service.
            <ULink
              :to="`${base}/domains`"
              class="text-primary"
            >
              Add a domain
            </ULink>
          </p>

          <UFormField
            v-if="internalAddress"
            label="Internal address"
            class="px-4 py-3"
            :ui="{ label: 'font-normal' }"
          >
            <CopyField
              label="Internal address"
              :value="internalAddress"
            />
          </UFormField>
        </PageGroup>

        <PageGroup
          v-if="instances"
          title="Instances"
          :description="instancesRunning"
          :empty="instances.length ? undefined : 'No instance is running.'"
        >
          <PageListRow
            v-for="instance in instances"
            :key="instance.pod"
            :name="instanceLabel(instance)"
            :status="instanceBadge(instance)"
          >
            <template
              v-if="instance.restarts"
              #default
            >
              <span class="whitespace-normal">{{ instanceRestarts(instance) }}</span>
            </template>
          </PageListRow>
        </PageGroup>
      </template>

      <PageGroup title="Usage">
        <PageGroupRow
          v-for="value in usage"
          :key="value.label"
          :label="value.label"
        >
          <NuxtLink
            :to="`${base}/metrics`"
            class="truncate text-highlighted hover:underline"
          >
            {{ value.text }}
          </NuxtLink>
        </PageGroupRow>
      </PageGroup>

      <PageGroup
        v-if="backupSettings"
        title="Backups"
      >
        <PageGroupRow label="Schedule">
          {{ backupSchedules[backupSettings.schedule].label }}
        </PageGroupRow>

        <PageGroupRow label="Last backup">
          <div
            v-if="backups?.[0]"
            class="flex flex-col gap-1 sm:items-end"
          >
            <NuxtTime
              :datetime="backups[0].createdAt"
              locale="en-US"
              date-style="medium"
              time-style="short"
            />
            <div class="flex items-center gap-2">
              <span
                v-if="backups[0].size !== null"
                class="text-muted"
              >{{ formatBytes(backups[0].size) }}</span>
              <StatusPill v-bind="backupStatusBadge(backups[0].status)" />
            </div>
          </div>
          <span
            v-else
            class="text-muted"
          >None yet</span>
        </PageGroupRow>
      </PageGroup>
    </aside>
  </div>
</template>
