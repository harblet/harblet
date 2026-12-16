<script setup lang="ts">
import type { FormError, FormSubmitEvent } from '@nuxt/ui'
import type { z } from 'zod'
import { domainSchema } from '#shared/schemas/domain'
import type { Status } from '~/utils/status'
import { LazyDomainsDeletionModal } from '#components'

const router = useRouter()
const id = computed(() => router.currentRoute.value.params.id as string)
const toast = useToast()
const overlay = useOverlay()
const deletionModal = overlay.create(LazyDomainsDeletionModal)
const { data: service } = await useFetch(`/api/services/${id.value}`, { key: `service-${id.value}` })
const { data: domains, error, refresh } = await useFetch(`/api/services/${id.value}/domains`, { key: `domains-${id.value}` })

if (error.value) {
  throw createError({ statusCode: error.value.statusCode, statusMessage: error.value.data?.message, fatal: true })
}

const { data: dns } = await useFetch('/api/dns', { key: 'dns' })
const { data: checks, status: checksStatus, refresh: refreshChecks } = useLazyFetch(`/api/services/${id.value}/domains/dns`, { key: `domains-dns-${id.value}`, server: false })

type Domain = NonNullable<typeof domains.value>[number]

const noCertificate: Status = { label: 'No certificate', color: 'error' }

const rows = computed(() => domains.value?.map((domain) => {
  const check = checks.value?.[domain.id]
  return {
    ...domain,
    check,
    dnsWrong: !!check && (check.status !== 'ok' || check.ipv6),
    status: [...(check ? [dnsStatus(check)] : []), ...(domain.certificate ? [] : [noCertificate])]
  }
}))

const form = useTemplateRef('form')
const state = reactive({ hostname: '' })
const { loading, withLoading } = useLoading()

async function onSubmit(event: FormSubmitEvent<z.output<typeof domainSchema>>) {
  try {
    await withLoading(async () => {
      await $fetch(`/api/services/${id.value}/domains`, { method: 'POST', body: event.data })
      await refresh()
    })
    refreshChecks()
    state.hostname = ''
    toast.add({ title: 'Domain added', color: 'success' })
  } catch (e) {
    const data = (e as { data?: { message?: string, data?: { errors?: FormError[] } } }).data
    if (data?.data?.errors) {
      form.value?.setErrors(data.data.errors)
    } else {
      toast.add({ title: data?.message ?? 'Adding the domain failed. Try again.', color: 'error' })
    }
  }
}

async function removeDomain(domain: Domain) {
  if (await deletionModal.open({ domain }).result) {
    await refresh()
  }
}
</script>

<template>
  <PageEmpty
    v-if="service?.worker"
    icon="i-lucide-globe"
    title="This service is a worker"
    description="Workers don't take requests, so set Type to Web service under Settings to add a domain."
  />

  <PageGroup
    v-else
    title="Domains"
    :description="`Point your domain at ${dns?.address ?? 'your server'} with a DNS A record, then add it here.`"
    docs="/docs/deploy/domains"
  >
    <PageListRow
      v-for="domain in rows"
      :key="domain.id"
      :name="domain.hostname"
      :to="`https://${domain.hostname}`"
      :status="domain.status"
      :actions="[{ label: 'Remove domain', icon: 'i-lucide-trash-2', onSelect: () => removeDomain(domain) }]"
    >
      <template
        v-if="domain.dnsWrong"
        #line
      >
        <div
          v-if="domain.check?.status !== 'ok' && dns?.address"
          class="flex items-center gap-2 whitespace-nowrap"
        >
          A record
          <CopyField
            label="A record"
            :value="dns.address"
            class="w-44"
          />
        </div>

        <UButton
          label="Check again"
          icon="i-lucide-refresh-cw"
          color="neutral"
          variant="outline"
          size="sm"
          :loading="checksStatus === 'pending'"
          class="ms-auto"
          @click="refreshChecks()"
        />
      </template>
    </PageListRow>

    <UForm
      ref="form"
      :schema="domainSchema"
      :state="state"
      @submit="onSubmit"
    >
      <PageListAddRow
        name="hostname"
        action="Add domain"
        :loading="loading"
      >
        <UInput
          v-model="state.hostname"
          placeholder="app.example.com"
          aria-label="Domain"
          class="w-full"
        />
      </PageListAddRow>
    </UForm>
  </PageGroup>
</template>
