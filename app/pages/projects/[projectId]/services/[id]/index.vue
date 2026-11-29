<script setup lang="ts">
import type { BadgeProps } from '@nuxt/ui'
import { backupSchedules } from '#shared/schemas/backup'
import { databaseEngines, databaseUrl, isDatabase } from '#shared/schemas/service'

const router = useRouter()
const projectId = computed(() => router.currentRoute.value.params.projectId as string)
const id = computed(() => router.currentRoute.value.params.id as string)
const base = computed(() => `/projects/${projectId.value}/services/${id.value}`)
const { copy } = useCopy()
const { data: service } = await useFetch(`/api/services/${id.value}`, { key: `service-${id.value}` })
const { data: deployments, refresh: refreshDeployments } = await useFetch(`/api/services/${id.value}/deployments`, { key: `deployments-${id.value}` })
const database = computed(() => !!service.value && isDatabase(service.value.type))
const web = computed(() => !!service.value && !database.value && !service.value.worker)
const { data: domains } = await useFetch(`/api/services/${id.value}/domains`, { key: `domains-${id.value}`, immediate: web.value })
const { data: backupSettings } = await useFetch(`/api/services/${id.value}/backup-settings`, { key: `backup-settings-/api/services/${id.value}`, immediate: database.value })
const { data: backups, refresh: refreshBackups } = await useFetch(`/api/services/${id.value}/backups`, { key: `backups-/api/services/${id.value}`, immediate: database.value })
const { data: instances, error: instancesError, refresh: refreshInstances } = useLazyFetch(`/api/services/${id.value}/instances`, { key: `instances-${id.value}`, server: false })
const { data: metrics, refresh: refreshMetrics } = useLazyFetch(`/api/services/${id.value}/metrics`, { key: `usage-${id.value}`, query: { range: '30m' }, server: false })

onMounted(() => {
  const timer = setInterval(() => {
    refreshDeployments({ dedupe: 'defer' })
    refreshInstances({ dedupe: 'defer' })
    refreshMetrics({ dedupe: 'defer' })
    if (database.value) {
      refreshBackups({ dedupe: 'defer' })
    }
  }, 5000)
  onBeforeUnmount(() => clearInterval(timer))
})

const undeployed = computed(() => deployments.value?.length === 0)
const newest = computed(() => deployments.value?.[0])
const live = computed(() => deployments.value?.find(deployment => deployment.status === 'succeeded'))
const running = computed(() => instances.value?.filter(instance => instance.state === 'running').length ?? 0)

const status = computed<BadgeProps | undefined>(() => {
  if (newest.value && ['queued', 'building', 'deploying'].includes(newest.value.status)) {
    return deploymentStatusBadge(newest.value.status)
  }
  if (!instances.value || !service.value) {
    return
  }
  if (running.value >= service.value.instances) {
    return { label: 'Running', color: 'success' }
  }
  const stopped = instances.value.find(instance => instance.state !== 'running')
  return stopped ? instanceBadge(stopped) : { label: 'Not running', color: 'error' }
})

const internalAddress = computed(() => web.value && live.value?.port ? `${service.value!.hostname}:${live.value.port}` : undefined)

const usage = computed(() => {
  const current = metrics.value?.current
  return [
    { label: 'CPU', text: current ? `${formatPercent(current.cpu)} of ${formatCores(current.cores)} cores` : '–' },
    { label: 'Memory', text: current ? formatBytes(current.memory) : '–' },
    { label: 'Network', text: current ? `${formatRate(current.networkIn) ?? '–'} in, ${formatRate(current.networkOut) ?? '–'} out` : '–' }
  ]
})

const shown = ref<Record<string, boolean>>({})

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
  <div class="mx-auto flex w-full flex-col gap-4 lg:max-w-3xl">
    <UEmpty
      v-if="undeployed"
      icon="i-lucide-cloud-upload"
      title="Not deployed yet"
      :description="database ? 'The connection details below stay the same, so you can already add them to your services. Then click Deploy to start the database.' : 'Set up what the service needs first, such as environment variables, domains and volumes. Then click Deploy.'"
      :actions="database ? [] : [{ label: 'Add environment variables', icon: 'i-lucide-braces', to: `${base}/variables` }]"
    />

    <template v-else>
      <UAlert
        v-if="newest?.status === 'failed'"
        color="error"
        variant="subtle"
        icon="i-lucide-circle-alert"
        title="The last deployment failed"
        :actions="[{ label: 'Show deployment', to: `${base}/deployments` }]"
      >
        <template #description>
          <NuxtTime
            v-if="newest.finishedAt"
            :datetime="newest.finishedAt"
            locale="en-US"
            date-style="medium"
            time-style="short"
          />: {{ newest.error }}
        </template>
      </UAlert>

      <UAlert
        v-if="instancesError"
        color="neutral"
        variant="subtle"
        icon="i-lucide-info"
        title="Loading the instances failed"
        :description="instancesError.data?.message"
      />

      <UPageCard
        variant="naked"
        :description="instances && service && service.instances > 1 ? `${running} of ${service.instances} instances running` : undefined"
      >
        <template #title>
          <div class="flex items-center gap-2">
            Status
            <UBadge
              v-if="status"
              v-bind="status"
              variant="subtle"
            />
          </div>
        </template>
      </UPageCard>

      <UPageCard variant="subtle">
        <dl
          v-if="live"
          class="grid grid-cols-[auto_1fr] items-center gap-x-8 gap-y-4 text-sm"
        >
          <dt class="text-muted">
            Live deployment
          </dt>
          <dd
            v-if="live.commitSha"
            class="flex min-w-0 flex-col"
          >
            <span class="truncate text-highlighted">{{ live.commitMessage }}</span>
            <span class="font-mono text-xs">{{ live.commitSha.slice(0, 7) }}</span>
          </dd>
          <dd
            v-else
            class="flex min-w-0 flex-col"
          >
            <span class="truncate text-highlighted">{{ live.image }}</span>
            <span
              v-if="live.imageDigest"
              class="font-mono text-xs"
            >
              {{ live.imageDigest.replace('sha256:', '').slice(0, 12) }}
            </span>
          </dd>

          <template v-if="live.user || live.trigger !== 'user'">
            <dt class="text-muted">
              Started by
            </dt>
            <dd>
              <UUser
                v-if="live.user"
                :name="live.user.name"
                :avatar="{ src: live.user.image ?? undefined, alt: live.user.name }"
                size="sm"
              />
              <UUser
                v-else
                v-bind="deploymentTriggerUser(live.trigger)"
                size="sm"
              />
            </dd>
          </template>

          <template v-if="live.finishedAt">
            <dt class="text-muted">
              Deployed
            </dt>
            <dd>
              <NuxtTime
                :datetime="live.finishedAt"
                locale="en-US"
                date-style="medium"
                time-style="short"
              />
            </dd>
          </template>
        </dl>

        <p
          v-else
          class="text-sm text-muted"
        >
          No deployment has succeeded yet.
        </p>
      </UPageCard>
    </template>

    <template v-if="connection">
      <UPageCard
        title="Connection"
        description="Services in this project connect with these details. Add the connection URL to a service's environment variables, for example as DATABASE_URL. Other projects and the internet can't reach the database."
        variant="naked"
      />

      <UPageCard variant="subtle">
        <UFormField
          v-for="field in connection"
          :key="field.label"
          :label="field.label"
        >
          <UInput
            :model-value="shown[field.label] || !field.masked ? field.value : field.masked"
            readonly
            class="w-full"
            :ui="{ base: 'font-mono', trailing: 'pe-1' }"
          >
            <template #trailing>
              <UButton
                v-if="field.masked"
                :icon="shown[field.label] ? 'i-lucide-eye-off' : 'i-lucide-eye'"
                color="neutral"
                variant="link"
                size="sm"
                :aria-label="shown[field.label] ? `Hide ${field.label}` : `Show ${field.label}`"
                @click="shown[field.label] = !shown[field.label]"
              />
              <UButton
                icon="i-lucide-copy"
                color="neutral"
                variant="link"
                size="sm"
                :aria-label="`Copy ${field.label}`"
                @click="copy(field.value)"
              />
            </template>
          </UInput>
        </UFormField>
      </UPageCard>
    </template>

    <template v-else-if="service && !undeployed">
      <UPageCard
        title="Addresses"
        variant="naked"
      />

      <UPageCard variant="subtle">
        <p
          v-if="service.worker"
          class="text-sm text-muted"
        >
          This service is a worker. It takes no requests, so it has no addresses.
        </p>

        <template v-else>
          <ul
            v-if="domains?.length"
            class="divide-y divide-default"
          >
            <li
              v-for="domain in domains"
              :key="domain.id"
              class="flex items-center gap-3 py-2"
            >
              <ULink
                :to="`https://${domain.hostname}`"
                target="_blank"
                class="flex-1 truncate font-medium text-highlighted"
              >
                {{ domain.hostname }}
              </ULink>
              <UBadge
                v-if="!domain.certificate"
                label="No certificate"
                icon="i-lucide-shield-alert"
                color="error"
                variant="subtle"
              />
            </li>
          </ul>

          <p
            v-else
            class="text-sm text-muted"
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
            help="Services in this project connect to this address. Other projects can't reach it."
          >
            <UInput
              :model-value="internalAddress"
              readonly
              class="w-full"
              :ui="{ base: 'font-mono', trailing: 'pe-1' }"
            >
              <template #trailing>
                <UButton
                  icon="i-lucide-copy"
                  color="neutral"
                  variant="link"
                  size="sm"
                  aria-label="Copy Internal address"
                  @click="copy(internalAddress)"
                />
              </template>
            </UInput>
          </UFormField>
        </template>
      </UPageCard>

      <template v-if="instances">
        <UPageCard
          title="Instances"
          variant="naked"
        />

        <UPageCard variant="subtle">
          <ul
            v-if="instances.length"
            class="divide-y divide-default"
          >
            <li
              v-for="instance in instances"
              :key="instance.pod"
              class="flex items-center gap-3 py-2"
            >
              <span class="flex-1 truncate font-medium text-highlighted">{{ instanceLabel(instance) }}</span>
              <span
                v-if="instance.restarts"
                class="text-sm text-muted"
              >
                {{ instance.restarts }} {{ instance.restarts === 1 ? 'restart' : 'restarts' }}
              </span>
              <UBadge
                v-bind="instanceBadge(instance)"
                variant="subtle"
              />
            </li>
          </ul>

          <p
            v-else
            class="text-sm text-muted"
          >
            No instance is running.
          </p>
        </UPageCard>
      </template>
    </template>

    <template v-if="!undeployed">
      <UPageCard
        title="Usage"
        variant="naked"
      />

      <div class="grid gap-4 sm:grid-cols-3">
        <UPageCard
          v-for="tile in usage"
          :key="tile.label"
          :title="tile.label"
          :description="tile.text"
          :to="`${base}/metrics`"
          variant="subtle"
          :ui="{ description: 'text-highlighted' }"
        />
      </div>

      <template v-if="backupSettings">
        <UPageCard
          title="Backups"
          variant="naked"
        />

        <UPageCard
          :to="`${base}/backups`"
          variant="subtle"
        >
          <dl class="grid grid-cols-[auto_1fr] items-center gap-x-8 gap-y-4 text-sm">
            <dt class="text-muted">
              Schedule
            </dt>
            <dd>
              {{ backupSchedules[backupSettings.schedule].label }}
            </dd>

            <dt class="text-muted">
              Last backup
            </dt>
            <dd
              v-if="backups?.[0]"
              class="flex items-center gap-2"
            >
              <UBadge
                v-bind="backupStatusBadge(backups[0].status)"
                variant="subtle"
              />
              <NuxtTime
                :datetime="backups[0].createdAt"
                locale="en-US"
                date-style="medium"
                time-style="short"
              />
              <span
                v-if="backups[0].size"
                class="text-muted"
              >
                {{ formatBytes(backups[0].size) }}
              </span>
            </dd>
            <dd
              v-else
              class="text-muted"
            >
              None yet
            </dd>
          </dl>
        </UPageCard>
      </template>
    </template>
  </div>
</template>
