<script setup lang="ts">
import type { BadgeProps, FormError, FormSubmitEvent } from '@nuxt/ui'
import type { z } from 'zod'
import { domainSchema } from '#shared/schemas/domain'
import { LazyDomainsDeletionModal } from '#components'

const router = useRouter()
const id = computed(() => router.currentRoute.value.params.id as string)
const toast = useToast()
const { copy } = useCopy()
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
type Check = NonNullable<typeof checks.value>[string]

function dnsBadge(check: Check): BadgeProps {
  if (check.status === 'missing') {
    return { label: 'No DNS record', icon: 'i-lucide-globe', color: 'error' }
  }
  if (check.status === 'mismatch') {
    return { label: 'DNS points elsewhere', icon: 'i-lucide-globe', color: 'warning' }
  }
  return check.ipv6
    ? { label: 'Remove AAAA record', icon: 'i-lucide-globe', color: 'warning' }
    : { label: 'DNS set', icon: 'i-lucide-globe', color: 'neutral' }
}

const rows = computed(() => domains.value?.map(domain => ({ ...domain, check: checks.value?.[domain.id] })))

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
  <div class="mx-auto flex w-full flex-col gap-4 lg:max-w-3xl">
    <UPageCard
      title="Domains"
      variant="naked"
    >
      <template #description>
        Point your domain at
        <template v-if="dns?.address">
          <span class="font-mono text-highlighted">{{ dns.address }}</span>
          <UButton
            icon="i-lucide-copy"
            color="neutral"
            variant="link"
            size="xs"
            aria-label="Copy address"
            class="ms-1 p-0 align-middle"
            @click="copy(dns.address)"
          />
        </template>
        <template v-else>
          your server
        </template>
        with a DNS A record, then add it here.
      </template>
    </UPageCard>

    <UAlert
      v-if="service?.worker"
      color="neutral"
      variant="subtle"
      icon="i-lucide-info"
      title="This service is a worker"
      description="Workers don't take requests, so they can't have domains. To add one, make the service a web service in its settings."
    />

    <UPageCard
      v-else
      variant="subtle"
    >
      <UForm
        ref="form"
        :schema="domainSchema"
        :state="state"
        class="flex items-start gap-2"
        @submit="onSubmit"
      >
        <UFormField
          name="hostname"
          class="flex-1"
        >
          <UInput
            v-model="state.hostname"
            placeholder="app.example.com"
            class="w-full"
          />
        </UFormField>
        <UButton
          type="submit"
          label="Add domain"
          icon="i-lucide-plus"
          :loading="loading"
        />
      </UForm>

      <ul
        v-if="rows?.length"
        class="divide-y divide-default"
      >
        <li
          v-for="domain in rows"
          :key="domain.id"
          class="py-2"
        >
          <div class="flex items-center gap-3">
            <ULink
              :to="`https://${domain.hostname}`"
              target="_blank"
              class="flex-1 truncate font-medium text-highlighted"
            >
              {{ domain.hostname }}
            </ULink>
            <UBadge
              v-if="domain.check"
              v-bind="dnsBadge(domain.check)"
              variant="subtle"
            />
            <UBadge
              v-if="!domain.certificate"
              label="No certificate"
              icon="i-lucide-shield-alert"
              color="error"
              variant="subtle"
            />
            <UButton
              icon="i-lucide-trash-2"
              color="error"
              variant="ghost"
              aria-label="Remove domain"
              @click="removeDomain(domain)"
            />
          </div>

          <div
            v-if="domain.check && (domain.check.status !== 'ok' || domain.check.ipv6)"
            class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted"
          >
            <template v-if="domain.check.status !== 'ok' && dns?.address">
              <span class="font-mono">A</span>
              <span class="truncate font-mono text-highlighted">{{ domain.hostname }}</span>
              <UIcon name="i-lucide-arrow-right" />
              <span class="font-mono text-highlighted">{{ dns.address }}</span>
              <UButton
                icon="i-lucide-copy"
                color="neutral"
                variant="link"
                size="xs"
                aria-label="Copy address"
                class="p-0"
                @click="copy(dns.address)"
              />
            </template>
            <UButton
              label="Check again"
              icon="i-lucide-refresh-cw"
              color="neutral"
              variant="link"
              size="sm"
              :loading="checksStatus === 'pending'"
              class="ms-auto p-0"
              @click="refreshChecks()"
            />
          </div>
        </li>
      </ul>

      <p
        v-else
        class="text-sm text-muted"
      >
        No domains yet.
      </p>
    </UPageCard>
  </div>
</template>
