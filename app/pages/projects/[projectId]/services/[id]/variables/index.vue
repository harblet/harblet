<script setup lang="ts">
import type { FormError, FormSubmitEvent } from '@nuxt/ui'
import type { z } from 'zod'
import { variablesSchema } from '#shared/schemas/variable'

const router = useRouter()
const id = computed(() => router.currentRoute.value.params.id as string)
const toast = useToast()
const { data: variables, error, refresh } = await useFetch(`/api/services/${id.value}/variables`, { key: `variables-${id.value}` })

if (error.value) {
  throw createError({ statusCode: error.value.statusCode, statusMessage: error.value.data?.message, fatal: true })
}

const form = useTemplateRef('form')
const state = reactive<{ variables: { key: string, value: string, shown: boolean }[] }>({ variables: [] })
const { loading, withLoading } = useLoading()
const { deploy } = useDeploy()

function snapshot(list: { key: string, value: string }[] = []) {
  return JSON.stringify(list.map(({ key, value }) => [key, value]))
}

const changed = computed(() => snapshot(state.variables) !== snapshot(variables.value))

function reset() {
  state.variables = variables.value?.map(variable => ({ ...variable, shown: false })) ?? []
  form.value?.clear()
}

watch(variables, reset, { immediate: true })

watch(() => state.variables.map(({ key }) => key), async () => {
  const names = form.value?.getErrors().flatMap(({ name }) => name?.endsWith('.key') ? [name] : []) ?? []
  if (names.length) {
    await form.value?.validate({ name: names, silent: true })
  }
})

function onAdd() {
  state.variables.push({ key: '', value: '', shown: true })
}

async function onRemove(index: number) {
  state.variables.splice(index, 1)
  const names = form.value?.getErrors().flatMap(({ name }) => {
    const match = name?.match(/^variables\.(\d+)\.(.+)$/)
    if (!match || Number(match[1]) === index) {
      return []
    }
    const row = Number(match[1])
    return [`variables.${row > index ? row - 1 : row}.${match[2]}`]
  }) ?? []
  form.value?.clear()
  if (names.length) {
    await form.value?.validate({ name: names, silent: true })
  }
}

async function onSubmit(event: FormSubmitEvent<z.output<typeof variablesSchema>>) {
  if (!changed.value) {
    return
  }
  const saveOnly = (event.submitter as HTMLButtonElement | null)?.value !== 'deploy'
  try {
    await withLoading(async () => {
      await $fetch(`/api/services/${id.value}/variables`, { method: 'PUT', body: event.data })
      await refresh()
    })
    toast.add({ title: 'Variables saved', description: saveOnly ? 'Deploy the service to apply them.' : undefined, color: 'success' })
    if (!saveOnly) {
      await deploy()
    }
  } catch (e) {
    const data = (e as { data?: { message?: string, data?: { errors?: FormError[] } } }).data
    if (data?.data?.errors) {
      form.value?.setErrors(data.data.errors)
    } else {
      toast.add({ title: data?.message ?? 'Saving the variables failed. Try again.', color: 'error' })
    }
  }
}
</script>

<template>
  <UForm
    id="service-variables"
    ref="form"
    :schema="variablesSchema"
    :state="state"
    class="flex flex-col gap-6"
    @submit="onSubmit"
  >
    <PageGroup
      v-if="state.variables.length"
      title="Environment variables"
    >
      <div
        v-for="(variable, index) in state.variables"
        :key="index"
        class="flex items-start gap-2 px-4 py-3"
      >
        <UFormField
          :name="`variables.${index}.key`"
          class="flex-1"
        >
          <UInput
            v-model="variable.key"
            placeholder="KEY"
            class="w-full"
            :ui="{ base: 'font-mono' }"
          />
        </UFormField>
        <UFormField
          :name="`variables.${index}.value`"
          class="flex-2"
        >
          <UTextarea
            v-if="variable.shown"
            v-model="variable.value"
            placeholder="value"
            :rows="1"
            autoresize
            class="w-full"
            :ui="{ base: 'font-mono' }"
          />
          <UInput
            v-else
            model-value="••••••••••••"
            readonly
            class="w-full"
            :ui="{ base: 'font-mono' }"
          />
        </UFormField>
        <UButton
          :icon="variable.shown ? 'i-lucide-eye-off' : 'i-lucide-eye'"
          color="neutral"
          variant="ghost"
          :aria-label="variable.shown ? 'Hide value' : 'Show value'"
          @click="variable.shown = !variable.shown"
        />
        <UTooltip text="Remove variable">
          <UButton
            icon="i-lucide-trash-2"
            color="neutral"
            variant="ghost"
            aria-label="Remove variable"
            @click="onRemove(index)"
          />
        </UTooltip>
      </div>

      <div class="px-4 py-3">
        <UButton
          label="Add variable"
          icon="i-lucide-plus"
          color="neutral"
          variant="outline"
          size="sm"
          @click="onAdd"
        />
      </div>
    </PageGroup>

    <PageEmpty
      v-else
      icon="i-lucide-braces"
      title="No environment variables"
      description="Add API keys, database URLs and other settings your service needs."
      docs="/docs/deploy/environment-variables"
    >
      <UButton
        label="Add variable"
        icon="i-lucide-plus"
        @click="onAdd"
      />
    </PageEmpty>

    <SaveBar
      v-if="changed"
      form="service-variables"
      description="Changes apply on the next deployment."
      :loading="loading"
      deploy
      @discard="reset"
    />
  </UForm>
</template>
