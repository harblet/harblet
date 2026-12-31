<script setup lang="ts">
import { LazyCertificatesDeletionModal, LazyCertificatesUploadModal } from '#components'

useHead({ title: 'Certificates' })

const overlay = useOverlay()
const uploadModal = overlay.create(LazyCertificatesUploadModal)
const deletionModal = overlay.create(LazyCertificatesDeletionModal)
const { data: certificates, error, refresh } = await useFetch('/api/certificates')

if (error.value) {
  throw createError({ statusCode: error.value.statusCode, statusMessage: error.value.data?.message ?? 'Loading certificates failed.', fatal: true })
}

type Certificate = NonNullable<typeof certificates.value>[number]

async function uploadCertificate() {
  if (await uploadModal.open().result) {
    await refresh()
  }
}

async function deleteCertificate(certificate: Certificate) {
  if (await deletionModal.open({ certificate }).result) {
    await refresh()
  }
}
</script>

<template>
  <PageFrame
    title="Settings"
    :tabs="settingsTabs"
  >
    <PageGroup
      v-if="certificates?.length"
      title="Certificates"
    >
      <template #action>
        <UButton
          label="Upload certificate"
          icon="i-lucide-upload"
          color="neutral"
          variant="outline"
          size="sm"
          @click="uploadCertificate"
        />
      </template>

      <PageListRow
        v-for="certificate in certificates"
        :key="certificate.id"
        :name="certificate.hostnames.join(', ')"
        mono
        icon="i-lucide-shield-check"
        :status="!certificate.managed || certificate.error ? expiryStatus(certificate.expiresAt) : undefined"
        :actions="certificate.managed ? [] : [{ label: 'Delete certificate', icon: 'i-lucide-trash-2', onSelect: () => deleteCertificate(certificate) }]"
        :error="certificate.error ?? undefined"
      >
        <span>{{ usedBy(certificate.domainCount, 'domain') }}</span>
        <span>{{ certificate.issuer }}</span>
        <span v-if="certificate.managed">Renews automatically</span>
        <span v-else>Uploaded <NuxtTime
          :datetime="certificate.createdAt"
          locale="en-US"
          date-style="medium"
        /></span>

        <template #aside>
          Expires <NuxtTime
            :datetime="certificate.expiresAt"
            locale="en-US"
            date-style="medium"
          />
        </template>
      </PageListRow>
    </PageGroup>

    <PageEmpty
      v-else
      icon="i-lucide-shield-check"
      title="No certificates yet"
      description="Harblet gets certificates for your domains from Let's Encrypt. Upload one to use your own instead, for example a wildcard certificate."
      docs="/docs/deploy/domains"
    >
      <UButton
        label="Upload certificate"
        icon="i-lucide-upload"
        @click="uploadCertificate"
      />
    </PageEmpty>
  </PageFrame>
</template>
