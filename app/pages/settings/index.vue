<script setup lang="ts">
import type { FormError, FormSubmitEvent } from '@nuxt/ui'
import type { z } from 'zod'
import { domainSchema } from '#shared/schemas/domain'

useHead({ title: 'Settings' })

const toast = useToast()
const { siteUrl } = useRuntimeConfig().public
const { data: dns } = await useFetch('/api/dns', { key: 'dns' })
const { protocol, hostname } = new URL(siteUrl)

const form = useTemplateRef('form')
const savedHostname = protocol === 'https:' ? hostname : ''
const state = reactive({ hostname: savedHostname })
const domainChanged = computed(() => state.hostname !== savedHostname)
const certificateHint = useCertificateHint(() => state.hostname)
const movedTo = ref<string>()
const { loading, withLoading } = useLoading()

const { data: update } = useLazyFetch('/api/settings/update', { key: 'update', server: false })
const updatingTo = ref<string>()
const restarting = ref(false)
const ready = ref(false)
const { loading: startingUpdate, withLoading: withStartingUpdate } = useLoading()

watch(update, (value) => {
  if (value?.update && !value.update.error) {
    updatingTo.value = value.update.version
  }
}, { immediate: true })

onMounted(() => {
  const timer = setInterval(async () => {
    if (!updatingTo.value || update.value?.update?.error) {
      return
    }
    const status = await $fetch('/api/settings/update', { timeout: 2000 }).catch(() => undefined)
    restarting.value ||= !status
    if (status?.version === updatingTo.value) {
      ready.value = true
      reloadNuxtApp()
    } else if (status && (!status.update || status.update.error)) {
      if (!status.update) {
        updatingTo.value = undefined
      }
      update.value = status
    }
  }, 2000)
  onBeforeUnmount(() => clearInterval(timer))
})

async function startUpdate() {
  try {
    const { version } = await withStartingUpdate(() => $fetch('/api/settings/update', { method: 'POST' }))
    updatingTo.value = version
    restarting.value = false
    update.value = update.value && { ...update.value, update: undefined }
  } catch (e) {
    toast.add({ title: (e as { data?: { message?: string } }).data?.message ?? 'Starting the update failed. Try again.', color: 'error' })
  }
}

async function onSubmit(event: FormSubmitEvent<z.output<typeof domainSchema>>) {
  if (event.data.hostname === savedHostname) {
    state.hostname = savedHostname
    return
  }
  try {
    await withLoading(() => $fetch('/api/settings/domain', { method: 'PUT', body: event.data }))
    movedTo.value = `https://${event.data.hostname}`
  } catch (e) {
    const data = (e as { data?: { message?: string, data?: { errors?: FormError[] } } }).data
    if (data?.data?.errors) {
      form.value?.setErrors(data.data.errors)
    } else {
      toast.add({ title: data?.message ?? 'Changing the domain failed. Try again.', color: 'error' })
    }
  }
}

function discardDomain() {
  state.hostname = savedHostname
  form.value?.clear()
}
</script>

<template>
  <PageFrame
    title="Settings"
    :tabs="settingsTabs"
  >
    <UAlert
      v-if="movedTo"
      color="success"
      variant="subtle"
      icon="i-lucide-circle-check"
      :title="`Harblet is moving to ${movedTo}`"
      description="It restarts now and is ready in a few seconds."
      :actions="[{ label: `Open ${movedTo}`, to: movedTo }]"
    />

    <UForm
      v-else
      id="domain"
      ref="form"
      :schema="domainSchema"
      :state="state"
      @submit="onSubmit"
    >
      <PageGroup
        title="Domain"
        :description="`Point the domain's DNS A record at ${dns?.address ?? 'this server'} before you save.`"
        docs="/docs/administration/harblet-domain"
      >
        <PageGroupRow
          label="Domain"
          name="hostname"
          :help="certificateHint"
        >
          <UInput
            v-model="state.hostname"
            placeholder="harblet.example.com"
            class="w-full"
          />
        </PageGroupRow>
      </PageGroup>
    </UForm>

    <UAlert
      v-if="update?.update?.error"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :title="`Updating to ${update.update.version} failed`"
      :description="update.update.error"
    />

    <PageGroup
      v-if="update"
      title="Updates"
      :description="update.available ? 'Updating restarts Harblet for a few seconds, and your services keep running.' : undefined"
      :docs="update.available ? '/docs/administration/updates' : undefined"
    >
      <PageGroupRow
        :label="`Harblet ${update.version}`"
        :description="!update.latest ? 'Checking for a newer version failed. Harblet asks api.github.com for it.' : update.available ? `Version ${update.latest.version} is available.` : 'This is the newest version.'"
      >
        <template v-if="update.available">
          <UButton
            label="Release notes"
            :to="update.latest?.url"
            target="_blank"
            color="neutral"
            variant="outline"
            size="sm"
            trailing-icon="i-lucide-arrow-up-right"
          />
          <UButton
            :label="`Update to ${update.latest?.version}`"
            size="sm"
            :loading="startingUpdate || !!updatingTo"
            @click="startUpdate"
          />
        </template>
      </PageGroupRow>
    </PageGroup>

    <SaveBar
      v-if="domainChanged && !movedTo"
      form="domain"
      :description="loading && certificateHint ? 'Getting the certificate, which can take a minute.' : 'Saving restarts Harblet, and everyone logs in again at the new address.'"
      :loading="loading"
      @discard="discardDomain"
    />

    <UModal
      :open="!!updatingTo"
      :title="update?.update?.error ? `Updating to ${updatingTo} failed` : `Updating Harblet to ${updatingTo}`"
      :description="update?.update?.error ?? 'Your services keep running. This page reloads when it\'s ready.'"
      :dismissible="false"
      :close="false"
    >
      <template
        v-if="!update?.update?.error"
        #body
      >
        <div class="flex flex-col gap-3 text-sm">
          <div class="flex items-center gap-2">
            <UIcon
              :name="restarting || ready ? 'i-lucide-circle-check' : 'i-lucide-loader-circle'"
              class="size-5 shrink-0"
              :class="restarting || ready ? 'text-success' : 'animate-spin text-primary'"
            />
            Downloading version {{ updatingTo }}
          </div>
          <div
            class="flex items-center gap-2"
            :class="{ 'text-dimmed': !restarting && !ready }"
          >
            <UIcon
              :name="ready ? 'i-lucide-circle-check' : restarting ? 'i-lucide-loader-circle' : 'i-lucide-circle'"
              class="size-5 shrink-0"
              :class="ready ? 'text-success' : { 'animate-spin text-primary': restarting }"
            />
            Restarting Harblet
          </div>
        </div>
      </template>

      <template
        v-else
        #footer
      >
        <UButton
          label="Close"
          color="neutral"
          variant="outline"
          @click="updatingTo = undefined"
        />
      </template>
    </UModal>
  </PageFrame>
</template>
