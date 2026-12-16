<script setup lang="ts">
import { LazyProjectsCreationModal } from '#components'

useHead({ title: 'Projects' })

const overlay = useOverlay()
const creationModal = overlay.create(LazyProjectsCreationModal)
const { data, error } = await useFetch('/api/projects')

if (error.value) {
  throw createError({ statusCode: error.value.statusCode, statusMessage: error.value.data?.message ?? 'Loading projects failed.', fatal: true })
}

const projects = computed(() => data.value?.map(project => ({
  ...project,
  deployedAt: project.services.flatMap(service => service.deployments).map(deployment => deployment.createdAt).sort().at(-1)
})))
</script>

<template>
  <PageFrame title="Projects">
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

    <PageGroup
      v-else
      title="Projects"
      bare
    >
      <template #action>
        <UButton
          label="New project"
          icon="i-lucide-plus"
          color="neutral"
          variant="outline"
          size="sm"
          @click="creationModal.open()"
        />
      </template>

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <NuxtLink
          v-for="project in projects"
          :key="project.id"
          :to="`/projects/${project.id}`"
          class="group flex flex-col overflow-hidden rounded-xl border border-default bg-elevated/50 transition-colors hover:border-accented"
        >
          <div class="flex items-center justify-between gap-2 px-4 pt-3.5 pb-3">
            <span class="truncate font-medium text-highlighted">{{ project.name }}</span>
            <UIcon
              name="i-lucide-arrow-right"
              class="size-4 shrink-0 text-dimmed opacity-0 transition-opacity group-hover:opacity-100"
            />
          </div>

          <div class="mx-3 flex min-h-28 flex-1 flex-wrap content-center items-center justify-center gap-2 rounded-lg border border-default bg-default bg-[radial-gradient(circle,var(--ui-border-accented)_1px,transparent_1px)] bg-size-[14px_14px] p-3">
            <span
              v-for="service in project.services.slice(0, 4)"
              :key="service.id"
              class="inline-flex max-w-full items-center gap-1.5 rounded-md border border-default bg-elevated px-2 py-1 text-xs text-default shadow-xs"
            >
              <UIcon
                :name="serviceIcon(service.type)"
                class="size-3.5 shrink-0 text-muted"
              />
              <span class="truncate">{{ service.name }}</span>
            </span>
            <span
              v-if="project.services.length > 4"
              class="text-xs text-muted"
            >+{{ project.services.length - 4 }}</span>
            <span
              v-if="!project.services.length"
              class="text-xs text-dimmed"
            >No services</span>
          </div>

          <div class="flex items-center gap-1.5 px-4 py-3 text-xs text-muted">
            <span>{{ serviceCount(project.services.length) }}</span>
            <template v-if="project.deployedAt">
              <span class="text-dimmed">·</span>
              <span>
                Deployed
                <NuxtTime
                  :datetime="project.deployedAt"
                  locale="en-US"
                  relative
                />
              </span>
            </template>
          </div>
        </NuxtLink>
      </div>
    </PageGroup>
  </PageFrame>
</template>
