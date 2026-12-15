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
        :status="expiryStatus(certificate.expiresAt)"
        :actions="[{ label: 'Delete certificate', icon: 'i-lucide-trash-2', onSelect: () => deleteCertificate(certificate) }]"
      >
        <span>{{ usedBy(certificate.domainCount, 'domain') }}</span>
        <span>{{ certificate.issuer }}</span>
        <span>Uploaded <NuxtTime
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
      description="A domain needs a certificate before a service can use it."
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
