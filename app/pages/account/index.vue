<script setup lang="ts">
import type { FormError, FormSubmitEvent } from '@nuxt/ui'
import type { z } from 'zod'
import { accountSchema, passwordSchema } from '#shared/schemas/account'

useHead({ title: 'Account' })

const toast = useToast()
const { user, fetchSession } = useUserSession()

const profileForm = useTemplateRef('profileForm')
const profile = reactive({ name: user.value?.name ?? '' })
const profileChanged = computed(() => !!user.value && profile.name !== user.value.name)
const { loading: savingProfile, withLoading: withSavingProfile } = useLoading()

const passwordForm = useTemplateRef('passwordForm')
const password = reactive({ currentPassword: '', newPassword: '' })
const { loading: changingPassword, withLoading: withChangingPassword } = useLoading()

async function saveProfile(event: FormSubmitEvent<z.output<typeof accountSchema>>) {
  if (!profileChanged.value) {
    return
  }
  try {
    await withSavingProfile(async () => {
      await $fetch('/api/account', { method: 'PATCH', body: event.data })
      await fetchSession({ force: true })
    })
    profile.name = event.data.name
    toast.add({ title: 'Name saved', color: 'success' })
  } catch (e) {
    const data = (e as { data?: { message?: string, data?: { errors?: FormError[] } } }).data
    if (data?.data?.errors) {
      profileForm.value?.setErrors(data.data.errors)
    } else {
      toast.add({ title: data?.message ?? 'Saving your name failed. Try again.', color: 'error' })
    }
  }
}

function discardProfile() {
  profile.name = user.value?.name ?? ''
  profileForm.value?.clear()
}

async function changePassword(event: FormSubmitEvent<z.output<typeof passwordSchema>>) {
  const { error } = await withChangingPassword(() => useAuthClient()!.changePassword({ ...event.data, revokeOtherSessions: true }))
  if (error?.code === 'INVALID_PASSWORD') {
    passwordForm.value?.setErrors([{ name: 'currentPassword', message: 'This isn\'t your current password' }])
  } else if (error) {
    toast.add({ title: error.message ?? 'Changing your password failed. Try again.', color: 'error' })
  } else {
    password.currentPassword = ''
    password.newPassword = ''
    toast.add({ title: 'Password changed', color: 'success' })
  }
}
</script>

<template>
  <PageFrame title="Account">
    <UForm
      id="profile"
      ref="profileForm"
      :schema="accountSchema"
      :state="profile"
      @submit="saveProfile"
    >
      <PageGroup title="Profile">
        <PageGroupRow
          label="Name"
          name="name"
        >
          <UInput
            v-model="profile.name"
            autocomplete="name"
            class="w-full"
          />
        </PageGroupRow>

        <PageGroupRow label="Email">
          <span class="truncate">{{ user?.email }}</span>
        </PageGroupRow>
      </PageGroup>
    </UForm>

    <UForm
      ref="passwordForm"
      :schema="passwordSchema"
      :state="password"
      @submit="changePassword"
    >
      <PageGroup title="Password">
        <PageGroupRow
          label="Current password"
          name="currentPassword"
        >
          <UInput
            v-model="password.currentPassword"
            type="password"
            autocomplete="current-password"
            class="w-full"
          />
        </PageGroupRow>

        <PageGroupRow
          label="New password"
          name="newPassword"
        >
          <UInput
            v-model="password.newPassword"
            type="password"
            placeholder="At least 8 characters"
            autocomplete="new-password"
            class="w-full"
          />
        </PageGroupRow>

        <PageGroupRow description="Changing your password logs you out on your other devices.">
          <UButton
            type="submit"
            label="Change password"
            size="sm"
            :loading="changingPassword"
          />
        </PageGroupRow>
      </PageGroup>
    </UForm>

    <SaveBar
      v-if="profileChanged"
      form="profile"
      :loading="savingProfile"
      @discard="discardProfile"
    />
  </PageFrame>
</template>
