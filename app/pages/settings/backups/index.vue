<script setup lang="ts">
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
  return Promise.all([refresh(), refreshNuxtData(['backup-settings-/api/settings', 'backups-/api/settings'])])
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

const appSecret = ref<string>()
const appSecretShown = ref(false)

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
    <PageGroup
      v-if="destinations?.length"
      title="Backup destinations"
    >
      <template #action>
        <UButton
          label="Add destination"
          icon="i-lucide-plus"
          color="neutral"
          variant="outline"
          size="sm"
          @click="addDestination"
        />
      </template>

      <PageListRow
        v-for="destination in destinations"
        :key="destination.id"
        :name="destination.name"
        icon="i-lucide-database-backup"
        :actions="[{ label: 'Remove destination', icon: 'i-lucide-trash-2', onSelect: () => deleteDestination(destination) }]"
      >
        <span class="font-mono text-xs">{{ destination.config.bucket }}{{ destination.config.prefix ? `/${destination.config.prefix}` : '' }}</span>
        <span
          v-if="destination.config.endpoint"
          class="font-mono text-xs"
        >{{ destination.config.endpoint }}</span>
        <span v-else>Amazon S3 ({{ destination.config.region }})</span>
        <span>Added <NuxtTime
          :datetime="destination.createdAt"
          locale="en-US"
          date-style="medium"
        /></span>

        <template #aside>
          {{ usedBy(destination.databaseCount, 'database') }}
        </template>
      </PageListRow>
    </PageGroup>

    <PageEmpty
      v-else
      icon="i-lucide-database-backup"
      title="No backup destinations yet"
      description="Add a bucket from Amazon S3 or any S3-compatible storage to back up to."
      docs="/docs/backups/backup-destinations"
    >
      <UButton
        label="Add destination"
        icon="i-lucide-plus"
        @click="addDestination"
      />
    </PageEmpty>

    <BackupsPanel
      api="/api/settings"
      title="Harblet's database"
      description="Holds the accounts, projects, services and their settings, not the data in your databases."
      history-description="A backup is restored while Harblet is installed on a new server."
      history-docs="/docs/backups/harblet-backups"
      @saved="refresh"
    >
      <PageGroup
        title="App secret"
        description="Keep a copy somewhere safe: a backup can't be fully restored without the app secret, and the backup doesn't contain it."
        docs="/docs/backups/harblet-backups"
      >
        <PageGroupRow label="App secret">
          <span class="truncate font-mono text-xs">{{ appSecretShown ? appSecret : '•'.repeat(32) }}</span>
          <UButton
            :icon="appSecretShown ? 'i-lucide-eye-off' : 'i-lucide-eye'"
            color="neutral"
            variant="ghost"
            size="sm"
            :aria-label="appSecretShown ? 'Hide app secret' : 'Show app secret'"
            @click="toggleAppSecret"
          />
          <UButton
            icon="i-lucide-copy"
            color="neutral"
            variant="ghost"
            size="sm"
            aria-label="Copy app secret"
            @click="copyAppSecret"
          />
        </PageGroupRow>
      </PageGroup>
    </BackupsPanel>
  </PageFrame>
</template>
