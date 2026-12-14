<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import { LazyBackupDestinationsCreationModal, LazyBackupDestinationsDeletionModal } from '#components'

useHead({ title: 'Backups' })

const toast = useToast()
const { copy } = useCopy()
const overlay = useOverlay()
const creationModal = overlay.create(LazyBackupDestinationsCreationModal)
const deletionModal = overlay.create(LazyBackupDestinationsDeletionModal)
const { data: destinations, error, refresh } = await useFetch('/api/backup-destinations')

if (error.value) {
  throw createError({ statusCode: error.value.statusCode, statusMessage: error.value.data?.message ?? 'Loading backup destinations failed.', fatal: true })
}

type Destination = NonNullable<typeof destinations.value>[number]

function refreshDestinations() {
  return Promise.all([refresh(), refreshNuxtData('backup-settings-/api/settings')])
}

async function addDestination() {
  if (await creationModal.open().result) {
    await refreshDestinations()
  }
}

async function deleteDestination(destination: Destination) {
  if (await deletionModal.open({ destination }).result) {
    await refreshDestinations()
  }
}

function databaseCount(count: number) {
  if (count === 0) {
    return 'No databases'
  }
  return count === 1 ? '1 database' : `${count} databases`
}

const columns: TableColumn<Destination>[] = [
  { accessorKey: 'name', header: 'Name' },
  { id: 'bucket', header: 'Bucket' },
  { id: 'storage', header: 'Storage' },
  { accessorKey: 'databaseCount', header: 'Used by' },
  { accessorKey: 'createdAt', header: 'Added' },
  { id: 'actions', meta: { class: { th: 'w-px', td: 'w-px' } } }
]

const appSecret = ref<string>()
const appSecretShown = ref(false)
const restoreCommand = 'sudo HARBLET_APP_SECRET=YOUR_APP_SECRET HARBLET_BACKUP=backup.dump sh install.sh'

async function loadAppSecret() {
  try {
    appSecret.value ??= (await $fetch('/api/settings/app-secret')).appSecret
  } catch {
    toast.add({ title: 'Loading the app secret failed. Try again.', color: 'error' })
  }
  return appSecret.value
}

async function toggleAppSecret() {
  appSecretShown.value = !appSecretShown.value && !!await loadAppSecret()
}

async function copyAppSecret() {
  const secret = await loadAppSecret()
  if (secret) {
    await copy(secret)
  }
}
</script>

<template>
  <PageFrame
    title="Settings"
    :tabs="settingsTabs"
  >
    <div class="mx-auto flex w-full flex-col gap-4 lg:max-w-3xl">
      <UPageCard
        title="Backup destinations"
        variant="naked"
        orientation="horizontal"
      >
        <UButton
          label="Add destination"
          icon="i-lucide-plus"
          class="w-fit lg:ms-auto"
          @click="addDestination"
        />
      </UPageCard>

      <UTable
        v-if="destinations?.length"
        :data="destinations"
        :columns="columns"
      >
        <template #bucket-cell="{ row }">
          <span class="font-mono">{{ row.original.config.bucket }}{{ row.original.config.prefix ? `/${row.original.config.prefix}` : '' }}</span>
        </template>

        <template #storage-cell="{ row }">
          <span
            v-if="row.original.config.endpoint"
            class="font-mono"
          >{{ row.original.config.endpoint }}</span>
          <template v-else>
            Amazon S3 ({{ row.original.config.region }})
          </template>
        </template>

        <template #databaseCount-cell="{ row }">
          {{ databaseCount(row.original.databaseCount) }}
        </template>

        <template #createdAt-cell="{ row }">
          <NuxtTime
            :datetime="row.original.createdAt"
            locale="en-US"
            date-style="medium"
          />
        </template>

        <template #actions-cell="{ row }">
          <UButton
            icon="i-lucide-trash-2"
            color="error"
            variant="ghost"
            aria-label="Remove destination"
            @click="deleteDestination(row.original)"
          />
        </template>
      </UTable>

      <UEmpty
        v-else
        icon="i-lucide-database-backup"
        title="No backup destinations yet"
        description="Databases back up to a destination. Add a bucket from Amazon S3 or any S3-compatible storage."
        :actions="[{ label: 'Add destination', icon: 'i-lucide-plus', onClick: addDestination }]"
      />

      <BackupsPanel
        api="/api/settings"
        description="Harblet dumps its own database, which holds the accounts, projects, services and their settings, and stores the file at the destination."
      />

      <UPageCard
        title="App secret"
        description="Harblet encrypts environment variables, database passwords, private keys and access keys with the app secret of this install. The secret isn't in the backup, and a backup restored on a new server can't read these values without it. Keep a copy somewhere safe."
        variant="naked"
      />

      <UPageCard variant="subtle">
        <UInput
          :model-value="appSecretShown ? appSecret : '•'.repeat(32)"
          readonly
          aria-label="App secret"
          class="w-full"
          :ui="{ base: 'font-mono', trailing: 'pe-1' }"
        >
          <template #trailing>
            <UButton
              :icon="appSecretShown ? 'i-lucide-eye-off' : 'i-lucide-eye'"
              color="neutral"
              variant="link"
              size="sm"
              :aria-label="appSecretShown ? 'Hide app secret' : 'Show app secret'"
              @click="toggleAppSecret"
            />
            <UButton
              icon="i-lucide-copy"
              color="neutral"
              variant="link"
              size="sm"
              aria-label="Copy app secret"
              @click="copyAppSecret"
            />
          </template>
        </UInput>
      </UPageCard>

      <UPageCard
        title="Restore"
        description="A backup is restored while Harblet is installed on a fresh server. Take the newest file from the folder harblet-system/postgres at the destination, copy it to the new server as backup.dump and run the install script there with the app secret and the file. Services and databases aren't started again by the restore."
        variant="naked"
      />

      <UPageCard variant="subtle">
        <UInput
          :model-value="restoreCommand"
          readonly
          aria-label="Install command that restores the backup"
          class="w-full"
          :ui="{ base: 'font-mono text-xs', trailing: 'pe-1' }"
        >
          <template #trailing>
            <UButton
              icon="i-lucide-copy"
              color="neutral"
              variant="link"
              size="sm"
              aria-label="Copy command"
              @click="copy(restoreCommand)"
            />
          </template>
        </UInput>
      </UPageCard>
    </div>
  </PageFrame>
</template>
