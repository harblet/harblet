<script setup lang="ts">
import type { DropdownMenuItem, FormError, FormSubmitEvent } from '@nuxt/ui'
import type { z } from 'zod'
import { backupSchedules, backupSettingsSchema, type BackupSchedule } from '#shared/schemas/backup'
import { LazyBackupsDeletionModal, LazyBackupsRestoreModal, LazyBackupsUploadModal } from '#components'

const props = defineProps<{
  api: `/api/services/${string}` | '/api/settings'
  title: string
  description?: string
  historyDescription?: string
  historyDocs?: string
  type?: string
  serviceId?: string
  online?: boolean
}>()

const emit = defineEmits<{ saved: [] }>()

const toast = useToast()
const overlay = useOverlay()
const deletionModal = overlay.create(LazyBackupsDeletionModal)
const restoreModal = overlay.create(LazyBackupsRestoreModal)
const uploadModal = overlay.create(LazyBackupsUploadModal)
const { user } = useUserSession()
const { data: settings, error, refresh: refreshSettings } = await useFetch(`${props.api}/backup-settings`, { key: `backup-settings-${props.api}` })
const { data: backups, refresh: refreshBackups } = await useFetch(`${props.api}/backups`, { key: `backups-${props.api}` })
const { data: restores, refresh: refreshRestores } = await useFetch(`${props.api}/restores`, { key: `restores-${props.api}`, immediate: !!props.type })

if (error.value) {
  throw createError({ statusCode: error.value.statusCode, statusMessage: error.value.data?.message, fatal: true })
}

type Backup = NonNullable<typeof backups.value>[number]

const destinations = computed(() => settings.value?.destinations.map(destination => ({ label: destination.name, value: destination.id })) ?? [])
const schedules = (Object.keys(backupSchedules) as BackupSchedule[]).map(schedule => ({ label: backupSchedules[schedule].label, value: schedule }))

const form = useTemplateRef('form')
const state = reactive<{ destinationId?: string, schedule: BackupSchedule, retention: number }>({ schedule: 'off', retention: 7 })
const { loading: saving, withLoading: withSaving } = useLoading()
const { loading: starting, withLoading: withStarting } = useLoading()

const saved = computed(() => ({
  destinationId: settings.value?.destinationId ?? undefined,
  schedule: settings.value?.schedule ?? 'off',
  retention: settings.value?.retention ?? 7
}))
const changed = computed(() => state.destinationId !== saved.value.destinationId || state.schedule !== saved.value.schedule || state.retention !== saved.value.retention)

function reset() {
  Object.assign(state, saved.value)
  form.value?.clear()
}

watch([() => saved.value.destinationId, () => saved.value.schedule, () => saved.value.retention], reset, { immediate: true })

const restore = computed(() => restores.value?.[0])
const backingUp = computed(() => !!backups.value?.some(backup => backup.status === 'running'))
const restoring = computed(() => restore.value?.status === 'running')
const running = computed(() => backingUp.value || restoring.value)
const restoreLabel = computed(() => {
  if (restoring.value) {
    return restore.value?.file && backingUp.value ? 'Waiting for the running backup before restoring' : 'Restoring'
  }
  return restore.value?.status === 'failed' ? 'Failed to restore' : 'Restored'
})

function refresh() {
  return Promise.all([refreshBackups({ dedupe: 'defer' }), props.type && refreshRestores({ dedupe: 'defer' })])
}

watch(running, (value, _, onCleanup) => {
  if (!value || import.meta.server) {
    return
  }
  const timer = setInterval(refresh, 2000)
  onCleanup(() => clearInterval(timer))
}, { immediate: true })

async function onSubmit(event: FormSubmitEvent<z.output<typeof backupSettingsSchema>>) {
  if (!changed.value) {
    return
  }
  try {
    await withSaving(async () => {
      await $fetch(`${props.api}/backup-settings`, { method: 'PUT', body: event.data })
      await refreshSettings()
    })
    emit('saved')
    toast.add({ title: 'Backup settings saved', color: 'success' })
  } catch (e) {
    const data = (e as { data?: { message?: string, data?: { errors?: FormError[] } } }).data
    if (data?.data?.errors) {
      form.value?.setErrors(data.data.errors)
    } else {
      toast.add({ title: data?.message ?? 'Saving the backup settings failed. Try again.', color: 'error' })
    }
  }
}

async function onBackup() {
  try {
    await withStarting(async () => {
      await $fetch(`${props.api}/backups`, { method: 'POST' })
      await refresh()
    })
  } catch (e) {
    toast.add({ title: (e as { data?: { message?: string } }).data?.message ?? 'Starting the backup failed. Try again.', color: 'error' })
  }
}

async function deleteBackup(backup: Backup) {
  if (await deletionModal.open({ backup }).result) {
    await refresh()
  }
}

async function restoreBackup(backup: Backup) {
  if (props.type && await restoreModal.open({ backup, type: props.type }).result) {
    await refresh()
  }
}

async function restoreFile() {
  if (props.serviceId && await uploadModal.open({ serviceId: props.serviceId }).result) {
    await refresh()
  }
}

function actions(backup: Backup): DropdownMenuItem[] {
  if (backup.status === 'running') {
    return []
  }
  const remove: DropdownMenuItem = { label: 'Delete backup', icon: 'i-lucide-trash-2', color: 'error', onSelect: () => deleteBackup(backup) }
  if (backup.status === 'failed') {
    return [remove]
  }
  const download: DropdownMenuItem = { label: 'Download backup', icon: 'i-lucide-download', to: `/api/backups/${backup.id}/download`, external: true }
  return props.type
    ? [{ label: 'Restore backup', icon: 'i-lucide-archive-restore', disabled: running.value, onSelect: () => restoreBackup(backup) }, download, remove]
    : [download, remove]
}
</script>

<template>
  <PageEmpty
    v-if="type && !settings?.destinations.length"
    icon="i-lucide-database-backup"
    title="No backup destination yet"
    :description="user?.role === 'admin' ? 'Add a destination first, then choose it here.' : 'Ask an admin to add a backup destination, then choose it here.'"
  >
    <template
      v-if="user?.role === 'admin'"
      #default
    >
      <UButton
        label="Add destination"
        icon="i-lucide-plus"
        to="/settings/backups"
      />
    </template>
  </PageEmpty>

  <PageGroup
    v-else-if="!settings?.destinations.length"
    :title="title"
    :description="description"
    empty="Add a backup destination first."
  />

  <UForm
    v-else
    id="backup-settings"
    ref="form"
    :schema="backupSettingsSchema"
    :state="state"
    @submit="onSubmit"
  >
    <PageGroup
      :title="title"
      :description="description"
    >
      <PageGroupRow
        label="Destination"
        name="destinationId"
      >
        <USelect
          v-model="state.destinationId"
          :items="destinations"
          placeholder="Choose a destination"
          class="w-full"
        />
      </PageGroupRow>

      <PageGroupRow
        label="Schedule"
        name="schedule"
      >
        <USelect
          v-model="state.schedule"
          :items="schedules"
          class="w-full"
        />
      </PageGroupRow>

      <PageGroupRow
        label="Scheduled backups to keep"
        name="retention"
      >
        <UInputNumber
          v-model="state.retention"
          :min="1"
          :max="100"
          class="w-full"
        />
      </PageGroupRow>
    </PageGroup>
  </UForm>

  <UAlert
    v-if="restore"
    :color="restore.status === 'failed' ? 'error' : restore.status === 'running' ? 'info' : 'neutral'"
    variant="subtle"
    :icon="restore.status === 'running' ? 'i-lucide-loader-circle' : 'i-lucide-archive-restore'"
    :description="restore.error ?? undefined"
    :ui="{ icon: restore.status === 'running' ? 'animate-spin' : '', description: 'whitespace-pre-wrap break-words' }"
  >
    <template #title>
      {{ restoreLabel }}
      <template v-if="restore.backup">
        the backup from
        <NuxtTime
          :datetime="restore.backup.createdAt"
          locale="en-US"
          date-style="medium"
          time-style="short"
        />
      </template>
      <template v-else-if="restore.file">
        the file {{ restore.file }}
      </template>
      <template v-else>
        a backup that was deleted since
      </template>
      <template v-if="restore.finishedAt">
        on
        <NuxtTime
          :datetime="restore.finishedAt"
          locale="en-US"
          date-style="medium"
          time-style="short"
        />
      </template>
    </template>
  </UAlert>

  <PageGroup
    v-if="type === 'postgres'"
    title="Restore from a file"
  >
    <PageGroupRow
      label="PostgreSQL dump"
      :description="online === false ? 'The database has to be running. Deploy it first.' : 'Replaces the whole database with a file from your computer, made with pg_dump.'"
    >
      <UButton
        label="Choose file"
        icon="i-lucide-upload"
        color="neutral"
        variant="outline"
        size="sm"
        :disabled="!online || restoring"
        @click="restoreFile"
      />
    </PageGroupRow>
  </PageGroup>

  <PageGroup
    v-if="settings?.destinations.length"
    title="History"
    :description="settings.destinationId ? historyDescription : 'Save a destination to start backing up.'"
    :docs="settings.destinationId ? historyDocs : undefined"
    :empty="backups?.length ? undefined : 'No backups yet. Click Back up now, or set a schedule.'"
  >
    <template #action>
      <UButton
        label="Back up now"
        icon="i-lucide-database-backup"
        color="neutral"
        variant="outline"
        size="sm"
        :loading="starting"
        :disabled="!settings.destinationId || running"
        @click="onBackup"
      />
    </template>

    <PageListRow
      v-for="backup in backups"
      :key="backup.id"
      name="this backup"
      :status="backupStatusBadge(backup.status)"
      :error="backup.error ?? undefined"
      menu
      :actions="actions(backup)"
    >
      <template #name>
        <NuxtTime
          :datetime="backup.createdAt"
          locale="en-US"
          date-style="medium"
          time-style="short"
        />
      </template>

      <span v-if="backup.user">{{ backup.user.name }}</span>
      <span v-else-if="backup.trigger === 'schedule'">Schedule</span>
      <span v-if="backup.size !== null">{{ formatBytes(backup.size) }}</span>
      <span v-if="backup.finishedAt">{{ formatDuration(backup.createdAt, backup.finishedAt) }}</span>
    </PageListRow>
  </PageGroup>

  <slot />

  <SaveBar
    v-if="changed"
    form="backup-settings"
    :loading="saving"
    @discard="reset"
  />
</template>
