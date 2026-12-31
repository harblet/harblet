<script setup lang="ts">
import type { FormError } from '@nuxt/ui'

const props = defineProps<{
  serviceId: string
}>()

const emit = defineEmits<{ close: [boolean] }>()

const partSize = 4 * 1024 * 1024

const toast = useToast()
const file = shallowRef<File | null>()
const error = ref<string>()
const uploaded = ref(0)
const { loading, withLoading } = useLoading()
const starting = computed(() => loading.value && uploaded.value === file.value?.size)
const controller = new AbortController()
let uploadId: string | undefined

function forget() {
  uploadId = undefined
  uploaded.value = 0
}

function discard() {
  if (uploadId) {
    $fetch(`/api/uploads/${uploadId}`, { method: 'DELETE' }).catch(() => {})
  }
  forget()
}

watch(file, () => {
  error.value = undefined
  discard()
})

async function upload({ name, size }: File) {
  uploadId ??= (await $fetch(`/api/services/${props.serviceId}/uploads`, { method: 'POST', body: { name, size }, signal: controller.signal })).id
  while (uploaded.value < size) {
    const end = Math.min(uploaded.value + partSize, size)
    await $fetch(`/api/uploads/${uploadId}`, {
      method: 'PUT',
      query: { offset: uploaded.value },
      body: file.value!.slice(uploaded.value, end),
      signal: controller.signal,
      retry: 10,
      retryDelay: 3000
    })
    uploaded.value = end
  }
  await $fetch(`/api/uploads/${uploadId}/restore`, { method: 'POST' })
}

async function onUpload() {
  const chosen = file.value
  if (!chosen) {
    return
  }
  error.value = undefined
  try {
    await withLoading(() => upload(chosen))
    emit('close', true)
  } catch (e) {
    if (controller.signal.aborted) {
      return
    }
    const { statusCode, data } = e as { statusCode?: number, data?: { message?: string, data?: { errors?: FormError[] } } }
    if (statusCode === 400 || statusCode === 404) {
      forget()
    }
    if (data?.data?.errors) {
      error.value = data.data.errors[0]?.message
    } else {
      toast.add({ title: data?.message ?? 'Uploading the file failed. Try again.', color: 'error' })
    }
  }
}

function cancel() {
  if (starting.value) {
    return
  }
  controller.abort()
  discard()
  emit('close', false)
}

function warn(event: BeforeUnloadEvent) {
  if (loading.value) {
    event.preventDefault()
  }
}

onMounted(() => window.addEventListener('beforeunload', warn))
onBeforeUnmount(() => window.removeEventListener('beforeunload', warn))
</script>

<template>
  <UModal
    title="Restore from a file?"
    description="Harblet loads the file into a new database and swaps it in, which closes open connections once. Everything that is in the database now is lost."
    :dismissible="!loading"
    :close="{ onClick: cancel }"
  >
    <template #body>
      <UFormField
        label="File"
        :error="error"
      >
        <UFileUpload
          v-model="file"
          label="Drop a file here or click to choose one"
          description="Made with pg_dump: .dump, .tar, .sql or .sql.gz"
          icon="i-lucide-upload"
          layout="list"
          position="inside"
          :file-image="false"
          :file-delete="!loading"
          :disabled="loading"
          class="min-h-32 w-full"
        />
      </UFormField>

      <div
        v-if="loading && file"
        class="mt-4 text-sm"
      >
        <div class="flex justify-between gap-2">
          <span>{{ starting ? 'Starting the restore' : 'Uploading. Keep this page open.' }}</span>
          <span class="text-muted tabular-nums">{{ formatBytes(uploaded) }} of {{ formatBytes(file.size) }}</span>
        </div>
        <UProgress
          :model-value="uploaded / file.size * 100"
          class="mt-2"
        />
      </div>
    </template>

    <template #footer>
      <UButton
        label="Cancel"
        color="neutral"
        variant="ghost"
        :disabled="starting"
        @click="cancel"
      />
      <UButton
        label="Upload and restore"
        color="error"
        :disabled="!file"
        :loading="loading"
        @click="onUpload"
      />
    </template>
  </UModal>
</template>
