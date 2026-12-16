<script setup lang="ts">
import type { FormError, FormSubmitEvent } from '@nuxt/ui'
import type { z } from 'zod'
import { cpuLimits, databaseMemoryLimits, databaseSettingsSchema, formatMemoryLimit, gitSettingsSchema, isDatabase, memoryLimits, serviceSettingsSchema } from '#shared/schemas/service'
import { volumeSchema } from '#shared/schemas/volume'
import { LazyDeployHookRegenerationModal, LazyServicesDeletionModal, LazyVolumesDeletionModal } from '#components'

const router = useRouter()
const id = computed(() => router.currentRoute.value.params.id as string)
const toast = useToast()
const overlay = useOverlay()
const deletionModal = overlay.create(LazyServicesDeletionModal)
const regenerationModal = overlay.create(LazyDeployHookRegenerationModal)
const volumeDeletionModal = overlay.create(LazyVolumesDeletionModal)
const { siteUrl } = useRuntimeConfig().public
const { data: service, refresh } = await useFetch(`/api/services/${id.value}`, { key: `service-${id.value}` })
const { data: volumes, error, refresh: refreshVolumes } = await useFetch(`/api/services/${id.value}/volumes`, { key: `volumes-${id.value}` })

if (error.value) {
  throw createError({ statusCode: error.value.statusCode, statusMessage: error.value.data?.message, fatal: true })
}

type Volume = NonNullable<typeof volumes.value>[number]
type Settings = z.output<typeof serviceSettingsSchema> | z.output<typeof gitSettingsSchema> | z.output<ReturnType<typeof databaseSettingsSchema>>

const database = computed(() => !!service.value && isDatabase(service.value.type))
const git = computed(() => service.value?.type === 'git')
const schema = computed(() => {
  const type = service.value?.type
  return type && isDatabase(type) ? databaseSettingsSchema(type) : git.value ? gitSettingsSchema : serviceSettingsSchema
})
const noLimit = { label: 'No limit', value: null }
const cpuLimitItems = [noLimit, ...cpuLimits.map(value => ({ label: `${value} ${value === 1 ? 'core' : 'cores'}`, value }))]
const memoryLimitItems = computed(() => {
  const type = service.value?.type
  const limits = type && isDatabase(type) ? databaseMemoryLimits(type) : memoryLimits
  return [noLimit, ...limits.map(value => ({ label: formatMemoryLimit(value), value }))]
})
const deployHookUrl = computed(() => service.value && new URL(`/api/hooks/${service.value.deployHookToken}`, siteUrl).href)

const saved = computed(() => {
  const value = service.value
  return {
    name: value?.name ?? '',
    image: value?.image ?? '',
    repository: value?.repository ?? '',
    gitConnectionId: value?.gitConnectionId ?? null,
    branch: value?.branch ?? '',
    autoDeploy: value?.autoDeploy ?? true,
    rootDirectory: value?.rootDirectory ?? '',
    dockerfilePath: value?.dockerfilePath ?? '',
    worker: value?.worker ?? false,
    port: value?.port,
    command: value?.command ?? '',
    healthCheckPath: value?.healthCheckPath ?? '',
    startTimeout: value?.startTimeout,
    cpuLimit: value?.cpuLimit,
    memoryLimit: value?.memoryLimit,
    instances: value?.instances
  }
})

const form = useTemplateRef('form')
const state = reactive({ ...saved.value })
const { loading, withLoading } = useLoading()
const { deploy } = useDeploy()

function edited(values: typeof saved.value) {
  return (Object.keys(values) as (keyof typeof values)[]).filter(key => (state[key] ?? null) !== (values[key] ?? null))
}

const changed = computed(() => edited(saved.value))

watch(saved, (value, previous) => {
  Object.assign(state, value, Object.fromEntries(edited(previous).map(key => [key, state[key]])))
})
const deployNeeded = computed(() => changed.value.some(key => !['name', 'autoDeploy'].includes(key)))

const serviceType = computed({
  get: () => state.worker ? 'worker' : 'web',
  set: (value) => {
    state.worker = value === 'worker'
    if (state.worker) {
      state.port = saved.value.port
      state.healthCheckPath = saved.value.healthCheckPath
    }
  }
})

function discard() {
  // A number field only takes over what was typed once it is left, so without this the number comes back after Discard.
  (document.activeElement as HTMLElement | null)?.blur()
  Object.assign(state, saved.value)
  form.value?.validate({ silent: true })
}

async function onSubmit(event: FormSubmitEvent<Settings>) {
  if (!changed.value.length) {
    return
  }
  const saveOnly = (event.submitter as HTMLButtonElement | null)?.value !== 'deploy'
  const description = saveOnly && deployNeeded.value ? 'Deploy the service to apply them.' : undefined
  try {
    await withLoading(async () => {
      await $fetch(`/api/services/${id.value}`, { method: 'PATCH', body: event.data })
      await refresh()
    })
    Object.assign(state, saved.value)
    volumeForm.value?.clear()
    toast.add({ title: 'Settings saved', description, color: 'success' })
    if (!saveOnly) {
      await deploy()
    }
  } catch (e) {
    const data = (e as { data?: { message?: string, data?: { errors?: FormError[] } } }).data
    if (data?.data?.errors) {
      form.value?.setErrors(data.data.errors)
    } else {
      toast.add({ title: data?.message ?? 'Saving the settings failed. Try again.', color: 'error' })
    }
  }
}

const volumeForm = useTemplateRef('volumeForm')
const volumeState = reactive({ mountPath: '' })
const { loading: addingVolume, withLoading: withAddingVolume } = useLoading()

async function addVolume(event: FormSubmitEvent<z.output<typeof volumeSchema>>) {
  try {
    await withAddingVolume(async () => {
      await $fetch(`/api/services/${id.value}/volumes`, { method: 'POST', body: event.data })
      await refreshVolumes()
    })
    volumeState.mountPath = ''
    state.instances = saved.value.instances
    toast.add({ title: 'Volume added', description: 'Deploy the service to apply it.', color: 'success' })
  } catch (e) {
    const data = (e as { data?: { message?: string, data?: { errors?: FormError[] } } }).data
    if (data?.data?.errors) {
      volumeForm.value?.setErrors(data.data.errors)
    } else {
      toast.add({ title: data?.message ?? 'Adding the volume failed. Try again.', color: 'error' })
    }
  }
}

async function removeVolume(volume: Volume) {
  if (await volumeDeletionModal.open({ volume }).result) {
    await refreshVolumes()
  }
}

async function regenerateDeployHook() {
  if (service.value && await regenerationModal.open({ service: service.value }).result) {
    await refresh()
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <UForm
      id="service-settings"
      ref="form"
      :schema="schema"
      :state="state"
      class="flex flex-col gap-6"
      @submit="onSubmit"
    >
      <PageGroup title="General">
        <PageGroupRow
          label="Name"
          name="name"
        >
          <UInput
            v-model="state.name"
            placeholder="Web"
            class="w-full"
          />
        </PageGroupRow>

        <PageGroupRow
          v-if="database"
          label="Version"
        >
          <span class="truncate font-mono">{{ service?.image }}</span>
        </PageGroupRow>
      </PageGroup>

      <template v-if="!database">
        <PageGroup
          title="Source"
          :docs="git ? '/docs/deploy/git-repositories' : '/docs/deploy/docker-images'"
        >
          <template v-if="git">
            <RepositoryField
              v-model:repository="state.repository"
              v-model:git-connection-id="state.gitConnectionId"
              v-model:branch="state.branch"
              row
            />

            <PageGroupRow
              label="Branch"
              name="branch"
            >
              <UInput
                v-model="state.branch"
                placeholder="main"
                class="w-full"
                :ui="{ base: 'font-mono' }"
              />
            </PageGroupRow>

            <PageGroupRow
              v-if="service?.gitConnection?.provider === 'github'"
              label="Deploy on push"
              :description="service.gitConnection.pushDeploys ? undefined : 'To deploy on push, an admin connects GitHub again in Settings → Git while Harblet is reachable from the internet.'"
              name="autoDeploy"
            >
              <USwitch
                :model-value="state.autoDeploy && service.gitConnection.pushDeploys"
                :disabled="!service.gitConnection.pushDeploys"
                class="sm:justify-end"
                @update:model-value="state.autoDeploy = $event"
              />
            </PageGroupRow>

            <PageGroupRow
              label="Root directory"
              description="Leave it empty for the top level."
              name="rootDirectory"
            >
              <UInput
                v-model="state.rootDirectory"
                placeholder="apps/web"
                class="w-full"
                :ui="{ base: 'font-mono' }"
              />
            </PageGroupRow>

            <PageGroupRow
              label="Dockerfile path"
              description="Leave it empty to use the Dockerfile in the root directory, or Railpack if there is none."
              name="dockerfilePath"
            >
              <UInput
                v-model="state.dockerfilePath"
                placeholder="Dockerfile"
                class="w-full"
                :ui="{ base: 'font-mono' }"
              />
            </PageGroupRow>
          </template>

          <template v-else>
            <PageGroupRow
              label="Image"
              name="image"
            >
              <UInput
                v-model="state.image"
                placeholder="nginx:latest"
                class="w-full"
                :ui="{ base: 'font-mono' }"
              />
            </PageGroupRow>

            <PageGroupRow
              label="Start command"
              description="Leave it empty to use the image's own."
              name="command"
            >
              <UInput
                v-model="state.command"
                placeholder="npm run worker"
                class="w-full"
                :ui="{ base: 'font-mono' }"
              />
            </PageGroupRow>
          </template>
        </PageGroup>

        <PageGroup title="Runtime">
          <PageGroupRow
            label="Type"
            :description="serviceTypes.find(type => type.value === serviceType)?.description"
            name="worker"
          >
            <USelect
              v-model="serviceType"
              :items="serviceTypes"
              class="w-full"
              :ui="{ itemDescription: 'whitespace-normal' }"
            />
          </PageGroupRow>

          <template v-if="!state.worker">
            <PageGroupRow
              label="Port"
              :description="git ? 'Leave it empty to use your PORT variable, the port the image exposes, or 8080.' : 'Leave it empty to use the port the image exposes.'"
              name="port"
            >
              <UInputNumber
                v-model="state.port"
                :min="1"
                :max="65535"
                :increment="false"
                :decrement="false"
                :format-options="{ useGrouping: false }"
                :placeholder="service?.deployedPort ? String(service.deployedPort) : 'Automatic'"
                class="w-full"
              />
            </PageGroupRow>

            <PageGroupRow
              label="Health check path"
              description="Leave it empty to only check that the port accepts connections."
              name="healthCheckPath"
            >
              <UInput
                v-model="state.healthCheckPath"
                placeholder="/health"
                class="w-full"
                :ui="{ base: 'font-mono' }"
              />
            </PageGroupRow>
          </template>

          <PageGroupRow
            label="Start timeout"
            name="startTimeout"
          >
            <UInputNumber
              v-model="state.startTimeout"
              :min="1"
              :max="60"
              :increment="false"
              :decrement="false"
              :format-options="{ style: 'unit', unit: 'minute', unitDisplay: 'long' }"
              class="w-full"
            />
          </PageGroupRow>
        </PageGroup>
      </template>

      <PageGroup
        title="Resources"
        :docs="database ? '/docs/deploy/databases' : undefined"
      >
        <PageGroupRow
          label="CPU limit"
          name="cpuLimit"
        >
          <USelect
            v-model="state.cpuLimit"
            :items="cpuLimitItems"
            placeholder="No limit"
            class="w-full"
          />
        </PageGroupRow>

        <PageGroupRow
          label="Memory limit"
          :description="database ? 'A database that reaches it is restarted.' : 'An instance that reaches it is restarted.'"
          name="memoryLimit"
        >
          <USelect
            v-model="state.memoryLimit"
            :items="memoryLimitItems"
            placeholder="No limit"
            class="w-full"
          />
        </PageGroupRow>
      </PageGroup>

      <PageGroup
        v-if="!database"
        title="Instances"
      >
        <PageGroupRow
          label="Instances"
          :description="volumes?.length ? 'A service with volumes runs as one instance.' : undefined"
          name="instances"
        >
          <UInputNumber
            v-model="state.instances"
            :min="1"
            :max="10"
            :disabled="!!volumes?.length"
            class="w-full"
          />
        </PageGroupRow>
      </PageGroup>
    </UForm>

    <template v-if="!database">
      <PageGroup
        title="Volumes"
        description="A service with volumes stays on one server and stops briefly during a deployment."
        docs="/docs/deploy/volumes"
      >
        <PageListRow
          v-for="volume in volumes"
          :key="volume.id"
          :name="volume.mountPath"
          mono
          :actions="[{ label: 'Remove volume', icon: 'i-lucide-trash-2', onSelect: () => removeVolume(volume) }]"
        />

        <UForm
          ref="volumeForm"
          :schema="volumeSchema"
          :state="volumeState"
          @submit="addVolume"
        >
          <PageListAddRow
            name="mountPath"
            action="Add volume"
            :loading="addingVolume"
          >
            <UInput
              v-model="volumeState.mountPath"
              placeholder="/data"
              aria-label="Path"
              class="w-full"
              :ui="{ base: 'font-mono' }"
            />
          </PageListAddRow>
        </UForm>
      </PageGroup>

      <PageGroup
        title="Deploy hook"
        description="Anyone with the URL can deploy the service, so store it as a secret."
        docs="/docs/deploy/deploy-hooks"
      >
        <template #action>
          <UButton
            label="Regenerate"
            color="neutral"
            variant="outline"
            size="sm"
            @click="regenerateDeployHook"
          />
        </template>

        <PageGroupRow label="URL">
          <CopyField
            v-if="deployHookUrl"
            label="URL"
            :value="deployHookUrl"
            class="sm:w-80"
          />
        </PageGroupRow>
      </PageGroup>
    </template>

    <DangerZone
      action="Delete service"
      :description="database ? 'Deletes the database with all its data and its deployments. This can\'t be undone.' : 'Deletes the service, its domains, environment variables and deployments. This can\'t be undone.'"
      @click="service && deletionModal.open({ service })"
    />

    <SaveBar
      v-if="changed.length"
      form="service-settings"
      :description="deployNeeded ? 'Changes apply on the next deployment.' : undefined"
      :loading="loading"
      :deploy="deployNeeded"
      @discard="discard"
    />
  </div>
</template>
