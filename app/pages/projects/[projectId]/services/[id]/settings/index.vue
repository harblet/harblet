<script setup lang="ts">
import type { FormError, FormSubmitEvent } from '@nuxt/ui'
import type { z } from 'zod'
import { cpuLimits, databaseMemoryLimits, databaseSettingsSchema, formatMemoryLimit, gitSettingsSchema, instancesSchema, isDatabase, memoryLimits, serviceSettingsSchema } from '#shared/schemas/service'
import { LazyDeployHookRegenerationModal, LazyServicesDeletionModal } from '#components'

const router = useRouter()
const id = computed(() => router.currentRoute.value.params.id as string)
const toast = useToast()
const { copy } = useCopy()
const overlay = useOverlay()
const deletionModal = overlay.create(LazyServicesDeletionModal)
const regenerationModal = overlay.create(LazyDeployHookRegenerationModal)
const { siteUrl } = useRuntimeConfig().public
const { data: service, refresh } = await useFetch(`/api/services/${id.value}`, { key: `service-${id.value}` })
const { data: volumes } = await useFetch(`/api/services/${id.value}/volumes`, { key: `volumes-${id.value}` })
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
const deployHookFields = computed(() => {
  if (!service.value) {
    return []
  }
  const url = new URL(`/api/hooks/${service.value.deployHookToken}`, siteUrl).href
  return [{ label: 'URL', value: url }, { label: 'Command', value: `curl --fail -X POST ${url}` }]
})

async function regenerateDeployHook() {
  if (service.value && await regenerationModal.open({ service: service.value }).result) {
    await refresh()
  }
}

const form = useTemplateRef('form')
const state = reactive<{
  name: string
  image: string
  repository: string
  gitConnectionId?: string | null
  branch: string
  autoDeploy: boolean
  rootDirectory: string
  dockerfilePath: string
  worker: boolean
  port?: number | null
  command: string
  healthCheckPath?: string | null
  startTimeout?: number
  cpuLimit?: number | null
  memoryLimit?: number | null
}>({ name: '', image: '', repository: '', branch: '', autoDeploy: true, rootDirectory: '', dockerfilePath: '', worker: false, command: '' })
const { loading, withLoading } = useLoading()
const instancesForm = useTemplateRef('instancesForm')
const instancesState = reactive<{ instances?: number }>({})
const { loading: scaling, withLoading: withScaling } = useLoading()

watch(service, (value) => {
  instancesState.instances = value?.instances
  Object.assign(state, {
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
    memoryLimit: value?.memoryLimit
  })
}, { immediate: true })

async function onSubmit(event: FormSubmitEvent<z.output<typeof serviceSettingsSchema> | z.output<typeof gitSettingsSchema> | z.output<ReturnType<typeof databaseSettingsSchema>>>) {
  const deploy = !database.value
    || (event.data.cpuLimit ?? null) !== service.value?.cpuLimit
    || (event.data.memoryLimit ?? null) !== service.value?.memoryLimit
  try {
    await withLoading(async () => {
      await $fetch(`/api/services/${id.value}`, { method: 'PATCH', body: event.data })
      await refresh()
    })
    toast.add({ title: 'Settings saved', description: deploy ? 'Deploy the service to apply them.' : undefined, color: 'success' })
  } catch (e) {
    const data = (e as { data?: { message?: string, data?: { errors?: FormError[] } } }).data
    if (data?.data?.errors) {
      form.value?.setErrors(data.data.errors)
    } else {
      toast.add({ title: data?.message ?? 'Saving the settings failed. Try again.', color: 'error' })
    }
  }
}

async function onInstancesSubmit(event: FormSubmitEvent<z.output<typeof instancesSchema>>) {
  try {
    await withScaling(async () => {
      await $fetch(`/api/services/${id.value}/instances`, { method: 'PUT', body: event.data })
      await refresh()
    })
    toast.add({ title: 'Instances saved', color: 'success' })
  } catch (e) {
    const data = (e as { data?: { message?: string, data?: { errors?: FormError[] } } }).data
    if (data?.data?.errors) {
      instancesForm.value?.setErrors(data.data.errors)
    } else {
      toast.add({ title: data?.message ?? 'Saving the instances failed. Try again.', color: 'error' })
    }
  }
}
</script>

<template>
  <div class="mx-auto flex w-full flex-col gap-4 lg:max-w-3xl">
    <UForm
      ref="form"
      :schema="schema"
      :state="state"
      class="flex flex-col gap-4"
      @submit="onSubmit"
    >
      <UPageCard
        title="Settings"
        :description="database ? 'Changes to the limits apply on the next deployment.' : git ? 'Changes to the repository, type, port, health check, start timeout and limits apply on the next deployment.' : 'Changes to the image, start command, type, port, health check, start timeout and limits apply on the next deployment.'"
        variant="naked"
        orientation="horizontal"
      >
        <UButton
          type="submit"
          label="Save"
          :loading="loading"
          class="w-fit lg:ms-auto"
        />
      </UPageCard>

      <UPageCard variant="subtle">
        <UFormField
          label="Name"
          name="name"
        >
          <UInput
            v-model="state.name"
            placeholder="Web"
            class="w-full"
          />
        </UFormField>

        <UFormField
          v-if="database"
          label="Version"
          help="Deploying restarts the database briefly and updates it to the newest patch release of this version."
        >
          <UInput
            :model-value="service?.image ?? ''"
            disabled
            class="w-full"
            :ui="{ base: 'font-mono' }"
          />
        </UFormField>

        <template v-else>
          <template v-if="git">
            <RepositoryField
              v-model:repository="state.repository"
              v-model:git-connection-id="state.gitConnectionId"
              v-model:branch="state.branch"
            />

            <UFormField
              label="Branch"
              name="branch"
            >
              <UInput
                v-model="state.branch"
                placeholder="main"
                class="w-full"
                :ui="{ base: 'font-mono' }"
              />
            </UFormField>

            <UFormField
              v-if="service?.gitConnection?.provider === 'github'"
              name="autoDeploy"
            >
              <USwitch
                :model-value="state.autoDeploy && service.gitConnection.pushDeploys"
                label="Deploy on push"
                :description="service.gitConnection.pushDeploys ? 'Deploys every commit that is pushed to the branch.' : 'This GitHub App has no webhook, so GitHub can\'t tell Harblet about pushes. To deploy on push, an admin connects GitHub again in Settings → Git while Harblet is reachable from the internet.'"
                :disabled="!service.gitConnection.pushDeploys"
                @update:model-value="state.autoDeploy = $event"
              />
            </UFormField>

            <UFormField
              label="Root directory"
              name="rootDirectory"
              help="Where your app lives in the repository. Leave it empty for the top level."
            >
              <UInput
                v-model="state.rootDirectory"
                placeholder="apps/web"
                class="w-full"
                :ui="{ base: 'font-mono' }"
              />
            </UFormField>

            <UFormField
              label="Dockerfile path"
              name="dockerfilePath"
              help="Relative to the root directory. Leave it empty to use a Dockerfile in the root directory if there is one, or Railpack if there isn't."
            >
              <UInput
                v-model="state.dockerfilePath"
                placeholder="Dockerfile"
                class="w-full"
                :ui="{ base: 'font-mono' }"
              />
            </UFormField>
          </template>

          <UFormField
            v-else
            label="Image"
            name="image"
            help="The Docker image to run, with its tag."
          >
            <UInput
              v-model="state.image"
              placeholder="nginx:latest"
              class="w-full"
              :ui="{ base: 'font-mono' }"
            />
          </UFormField>

          <UFormField
            v-if="!git"
            label="Start command"
            name="command"
            help="Runs instead of the image's default command, after its entrypoint. Leave it empty to use the image's own."
          >
            <UInput
              v-model="state.command"
              placeholder="npm run worker"
              class="w-full"
              :ui="{ base: 'font-mono' }"
            />
          </UFormField>

          <WorkerField v-model="state.worker" />

          <UFormField
            v-if="!state.worker"
            label="Port"
            name="port"
            :help="git ? 'The port your app listens on. Leave it empty to use your PORT variable, the port the image exposes, or 8080. Harblet passes it to your app as PORT.' : 'The port your app listens on. Leave it empty to use the port the image exposes.'"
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
          </UFormField>

          <UFormField
            v-if="!state.worker"
            label="Health check path"
            name="healthCheckPath"
            help="A new deployment gets traffic once this path answers with a 2xx or 3xx status. Leave it empty to only check that the port accepts connections."
          >
            <UInput
              v-model="state.healthCheckPath"
              placeholder="/health"
              class="w-full"
              :ui="{ base: 'font-mono' }"
            />
          </UFormField>

          <UFormField
            label="Start timeout"
            name="startTimeout"
            help="How many minutes a deployment may take to become ready before it fails."
          >
            <UInputNumber
              v-model="state.startTimeout"
              :min="1"
              :max="60"
              :increment="false"
              :decrement="false"
              class="w-full"
            />
          </UFormField>
        </template>

        <UFormField
          label="CPU limit"
          name="cpuLimit"
          :help="`The most CPU ${database ? 'the database' : 'each instance'} may use.`"
        >
          <USelect
            v-model="state.cpuLimit"
            :items="cpuLimitItems"
            placeholder="No limit"
            class="w-full"
          />
        </UFormField>

        <UFormField
          label="Memory limit"
          name="memoryLimit"
          :help="`The most memory ${database ? 'the database' : 'each instance'} may use. ${database ? 'A database' : 'An instance'} that reaches it is restarted.`"
        >
          <USelect
            v-model="state.memoryLimit"
            :items="memoryLimitItems"
            placeholder="No limit"
            class="w-full"
          />
        </UFormField>
      </UPageCard>
    </UForm>

    <template v-if="service && !database">
      <UForm
        ref="instancesForm"
        :schema="instancesSchema"
        :state="instancesState"
        class="flex flex-col gap-4"
        @submit="onInstancesSubmit"
      >
        <UPageCard
          title="Instances"
          description="How many copies of the service run at the same time. Harblet spreads them across your servers where it can and shares requests between them. A change applies right away, without a deployment."
          variant="naked"
          orientation="horizontal"
        >
          <UButton
            type="submit"
            label="Save"
            :loading="scaling"
            :disabled="!!volumes?.length"
            class="w-fit lg:ms-auto"
          />
        </UPageCard>

        <UPageCard variant="subtle">
          <UFormField
            label="Instances"
            name="instances"
            :help="volumes?.length ? 'A service with volumes runs as one instance, because its files live on one server.' : undefined"
          >
            <UInputNumber
              v-model="instancesState.instances"
              :min="1"
              :max="10"
              :disabled="!!volumes?.length"
              class="w-full"
            />
          </UFormField>
        </UPageCard>
      </UForm>

      <UPageCard
        title="Deploy hook"
        :description="git ? 'Send a POST request to this URL to deploy the service, for example at the end of your CI pipeline. Added as a push webhook in GitLab or another Git host, it deploys only pushes to the service\'s branch. Anyone with the URL can deploy, so store it as a secret.' : 'Send a POST request to this URL to deploy the service, for example at the end of your CI pipeline. Anyone with the URL can deploy, so store it as a secret.'"
        variant="naked"
        orientation="horizontal"
      >
        <UButton
          label="Regenerate"
          color="neutral"
          variant="outline"
          class="w-fit lg:ms-auto"
          @click="regenerateDeployHook"
        />
      </UPageCard>

      <UPageCard variant="subtle">
        <UFormField
          v-for="field in deployHookFields"
          :key="field.label"
          :label="field.label"
        >
          <UInput
            :model-value="field.value"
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
                :aria-label="`Copy ${field.label}`"
                @click="copy(field.value)"
              />
            </template>
          </UInput>
        </UFormField>
      </UPageCard>
    </template>

    <UPageCard
      title="Delete service"
      :description="database ? 'Deletes the database with all its data and its deployments. This can\'t be undone.' : 'Deletes the service, its domains, environment variables and deployments. This can\'t be undone.'"
      class="bg-linear-to-tl from-error/10 from-5% to-default"
    >
      <template #footer>
        <UButton
          label="Delete service"
          color="error"
          @click="service && deletionModal.open({ service })"
        />
      </template>
    </UPageCard>
  </div>
</template>
