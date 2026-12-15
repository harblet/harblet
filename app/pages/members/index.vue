<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import { LazyInvitationsCreationModal, LazyMembersDeletionModal } from '#components'

useHead({ title: 'Members' })

const toast = useToast()
const { copy } = useCopy()
const origin = useRequestURL().origin
const overlay = useOverlay()
const invitationModal = overlay.create(LazyInvitationsCreationModal)
const deletionModal = overlay.create(LazyMembersDeletionModal)
const { user } = useUserSession()
const { data: members, error, refresh } = await useFetch('/api/members')
const { data: invitations, error: invitationsError, refresh: refreshInvitations } = await useFetch('/api/invitations')

if (error.value) {
  throw createError({ statusCode: error.value.statusCode, statusMessage: error.value.data?.message ?? 'Loading members failed.', fatal: true })
}
if (invitationsError.value) {
  throw createError({ statusCode: invitationsError.value.statusCode, statusMessage: invitationsError.value.data?.message ?? 'Loading invitations failed.', fatal: true })
}

type Member = NonNullable<typeof members.value>[number]
type Invitation = NonNullable<typeof invitations.value>[number]

async function invite() {
  if (await invitationModal.open().result) {
    await refreshInvitations()
  }
}

async function setRole(member: Member, role: 'admin' | 'user') {
  try {
    await $fetch(`/api/members/${member.id}`, { method: 'PATCH', body: { role } })
    await refresh()
    toast.add({ title: role === 'admin' ? `${member.name} is now an admin` : `${member.name} is now a member`, color: 'success' })
  } catch (e) {
    toast.add({ title: (e as { data?: { message?: string } }).data?.message ?? 'Changing the role failed. Try again.', color: 'error' })
  }
}

async function removeMember(member: Member) {
  if (await deletionModal.open({ member }).result) {
    await Promise.all([refresh(), refreshInvitations()])
  }
}

function actions(member: Member): DropdownMenuItem[] {
  return [
    member.role === 'admin'
      ? { label: 'Make member', icon: 'i-lucide-user', onSelect: () => setRole(member, 'user') }
      : { label: 'Make admin', icon: 'i-lucide-shield', onSelect: () => setRole(member, 'admin') },
    { label: 'Remove from team', icon: 'i-lucide-user-minus', color: 'error', onSelect: () => removeMember(member) }
  ]
}

async function copyLink(invitation: Invitation) {
  await copy(`${origin}/join/${invitation.token}`, 'Link copied')
}

async function revoke(invitation: Invitation) {
  try {
    await $fetch(`/api/invitations/${invitation.id}`, { method: 'DELETE' })
    await refreshInvitations()
    toast.add({ title: 'Invitation revoked', color: 'success' })
  } catch (e) {
    toast.add({ title: (e as { data?: { message?: string } }).data?.message ?? 'Revoking the invitation failed. Try again.', color: 'error' })
  }
}

function isExpired(invitation: Invitation) {
  return new Date(invitation.expiresAt).getTime() < Date.now()
}
</script>

<template>
  <PageFrame title="Members">
    <PageGroup title="Members">
      <template #action>
        <UButton
          label="Invite member"
          icon="i-lucide-user-round-plus"
          color="neutral"
          variant="outline"
          size="sm"
          @click="invite"
        />
      </template>

      <PageListRow
        v-for="member in members"
        :key="member.id"
        :name="member.name"
        :avatar="{ src: member.image ?? undefined, alt: member.name }"
        :tag="member.id === user?.id ? 'You' : undefined"
        :actions="member.id === user?.id ? [] : actions(member)"
      >
        <span>{{ member.email }}</span>
        <span>Joined <NuxtTime
          :datetime="member.createdAt"
          locale="en-US"
          date-style="medium"
        /></span>

        <template #aside>
          {{ member.role === 'admin' ? 'Admin' : 'Member' }}
        </template>
      </PageListRow>
    </PageGroup>

    <PageGroup
      title="Invitations"
      :empty="invitations?.length ? undefined : 'No open invitations.'"
    >
      <PageListRow
        v-for="invitation in invitations"
        :key="invitation.id"
        :name="invitation.email"
        :avatar="{ icon: 'i-lucide-mail' }"
        :status="isExpired(invitation) ? { label: 'Expired', color: 'error' } : undefined"
        menu
        :actions="[{ label: 'Revoke invitation', icon: 'i-lucide-x', color: 'error', onSelect: () => revoke(invitation) }]"
      >
        <span>Invited by {{ invitation.inviter.name }}</span>
        <span>Expires <NuxtTime
          :datetime="invitation.expiresAt"
          locale="en-US"
          date-style="medium"
        /></span>

        <template #aside>
          {{ invitation.role === 'admin' ? 'Admin' : 'Member' }}
        </template>

        <template
          v-if="!isExpired(invitation)"
          #button
        >
          <UButton
            label="Copy link"
            color="neutral"
            variant="outline"
            size="sm"
            @click="copyLink(invitation)"
          />
        </template>
      </PageListRow>
    </PageGroup>
  </PageFrame>
</template>
