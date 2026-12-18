<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import { isDatabase } from '#shared/schemas/service'
import { LazyDatabasesCreationModal, LazyRepositoriesCreationModal, LazyServicesCreationModal, LazyTemplatesInstallationModal } from '#components'

definePageMeta({ fill: true })

const router = useRouter()
const id = computed(() => router.currentRoute.value.params.id as string)
const overlay = useOverlay()
const creationModal = overlay.create(LazyServicesCreationModal)
const repositoryCreationModal = overlay.create(LazyRepositoriesCreationModal)
const databaseCreationModal = overlay.create(LazyDatabasesCreationModal)
const templateInstallationModal = overlay.create(LazyTemplatesInstallationModal)
const { data, refresh } = await useFetch(`/api/projects/${id.value}/services`, { key: `services-${id.value}` })
const { data: instances, refresh: refreshInstances } = useLazyFetch(`/api/projects/${id.value}/instances`, { key: `project-instances-${id.value}`, server: false })

const services = computed<typeof data.value>(previous => data.value ?? previous)

onMounted(() => {
  const timer = setInterval(() => {
    refresh({ dedupe: 'defer' })
    refreshInstances({ dedupe: 'defer' })
  }, 5000)
  onBeforeUnmount(() => clearInterval(timer))
})

const bands = computed(() => {
  const cards = (services.value ?? []).map(service => ({
    ...service,
    detail: service.domains[0]?.hostname
      ?? (service.internalPort ? `${service.hostname}:${service.internalPort}` : undefined)
      ?? (service.type === 'git' ? `${service.repository?.replace('https://', '')} · ${service.branch}` : service.image),
    status: serviceStatus(service, service.deployments[0], instances.value?.filter(instance => instance.serviceId === service.id)),
    failedAt: service.deployments[0]?.status === 'failed' ? service.deployments[0].finishedAt : undefined
  }))
  return [
    cards.filter(card => !card.worker && !isDatabase(card.type)),
    cards.filter(card => card.worker),
    cards.filter(card => isDatabase(card.type))
  ].filter(band => band.length)
})

async function installTemplate() {
  if (await templateInstallationModal.open({ projectId: id.value }).result) {
    await refresh()
  }
}

const items: DropdownMenuItem[] = [
  { label: 'Git repository', icon: 'i-lucide-git-branch', onSelect: () => repositoryCreationModal.open({ projectId: id.value }) },
  { label: 'Docker image', icon: 'i-lucide-container', onSelect: () => creationModal.open({ projectId: id.value }) },
  { label: 'Database', icon: 'i-lucide-database', onSelect: () => databaseCreationModal.open({ projectId: id.value }) },
  { label: 'Template', icon: 'i-lucide-layout-template', onSelect: installTemplate }
]
</script>

<template>
  <PageGroup
    :title="bands.length ? 'Services' : undefined"
    bare
    class="flex min-h-0 flex-1 flex-col"
  >
    <template
      v-if="bands.length"
      #action
    >
      <UDropdownMenu
        :items="items"
        :content="{ align: 'end' }"
      >
        <UButton
          label="New service"
          icon="i-lucide-plus"
          color="neutral"
          variant="outline"
          size="sm"
        />
      </UDropdownMenu>
    </template>

    <div class="flex min-h-0 flex-1 overflow-auto rounded-xl border border-default bg-[radial-gradient(circle,var(--ui-border-accented)_1px,transparent_1px)] bg-size-[18px_18px]">
      <div
        v-if="!bands.length"
        class="m-auto w-full max-w-lg p-6"
      >
        <PageEmpty
          icon="i-lucide-layers"
          title="No services yet"
          description="Add a service to deploy a Git repository or a Docker image, create a database, or install a template."
          docs="/docs/deploy/projects-and-services"
          class="bg-default"
        >
          <UDropdownMenu :items="items">
            <UButton
              label="New service"
              icon="i-lucide-plus"
            />
          </UDropdownMenu>
        </PageEmpty>
      </div>

      <div
        v-else
        class="m-auto flex flex-col items-center gap-10 p-10"
      >
        <div
          v-for="(band, index) in bands"
          :key="index"
          class="flex flex-wrap justify-center gap-5"
        >
          <NuxtLink
            v-for="service in band"
            :key="service.id"
            :to="`/projects/${id}/services/${service.id}`"
            class="flex w-64 flex-col rounded-xl border border-default bg-default shadow-sm transition-colors hover:border-inverted/40"
          >
            <div class="flex items-center gap-2.5 px-4 pt-3.5">
              <UIcon
                :name="serviceIcon(service.type)"
                class="size-4 shrink-0 text-muted"
              />
              <span class="truncate font-medium text-highlighted">{{ service.name }}</span>
            </div>
            <div class="truncate pt-1 pr-4 pl-10.5 text-xs text-muted">
              {{ service.detail }}
            </div>

            <div class="mt-3.5 flex flex-col items-start gap-1 border-t border-default px-4 py-2.5 text-xs">
              <StatusPill
                v-if="service.status"
                v-bind="service.status"
                plain
              />
              <span
                v-else
                class="text-dimmed"
              >…</span>

              <span
                v-if="service.failedAt"
                class="flex items-center gap-1.5 text-error"
              >
                <UIcon
                  name="i-lucide-triangle-alert"
                  class="size-3.5 shrink-0"
                />
                <span>
                  Deploy failed
                  <NuxtTime
                    :datetime="service.failedAt"
                    locale="en-US"
                    relative
                  />
                </span>
              </span>
            </div>
          </NuxtLink>
        </div>
      </div>
    </div>
  </PageGroup>
</template>
