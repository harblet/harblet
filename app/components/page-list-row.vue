<script setup lang="ts">
import type { AvatarProps, DropdownMenuItem } from '@nuxt/ui'
import type { Status } from '~/utils/status'

const props = defineProps<{
  name: string
  to?: string
  mono?: boolean
  tag?: string
  icon?: string
  avatar?: AvatarProps
  status?: Status | Status[]
  actions?: DropdownMenuItem[]
  menu?: boolean
  error?: string
  wrap?: boolean
}>()

const facts = computed(() => props.wrap
  ? "-ms-4 flex flex-wrap items-baseline text-xs *:whitespace-nowrap *:before:inline-block *:before:w-4 *:before:text-center *:before:text-dimmed *:before:content-['·']"
  : "truncate [&>*+*]:before:mx-1.5 [&>*+*]:before:text-dimmed [&>*+*]:before:content-['·']")

const pills = computed(() => [props.status ?? []].flat())

const menuItems = computed(() => {
  const actions = props.actions ?? []
  return [
    actions.filter(action => action.color !== 'error'),
    actions.filter(action => action.color === 'error')
  ].filter(group => group.length)
})
</script>

<template>
  <div class="px-4 py-3 text-sm">
    <div class="flex min-h-10 items-center gap-3">
      <UAvatar
        v-if="avatar"
        v-bind="avatar"
        size="lg"
      />
      <div
        v-else-if="icon"
        class="flex size-9 shrink-0 items-center justify-center rounded-md border border-default bg-default"
      >
        <UIcon
          :name="icon"
          class="size-4 text-muted"
        />
      </div>

      <div
        class="min-w-0 flex-1"
        :class="{ 'overflow-hidden': wrap }"
      >
        <div class="flex items-center gap-2">
          <ULink
            v-if="to"
            :to="to"
            target="_blank"
            class="truncate font-medium text-highlighted hover:underline"
            :class="{ 'font-mono text-[13px]': mono }"
          >
            {{ name }}
          </ULink>
          <span
            v-else
            class="truncate font-medium text-highlighted"
            :class="{ 'font-mono text-[13px]': mono }"
          ><slot name="name">{{ name }}</slot></span>
          <span
            v-if="tag"
            class="text-xs whitespace-nowrap text-muted"
          >{{ tag }}</span>
        </div>

        <div
          v-if="$slots.default"
          class="text-muted"
          :class="facts"
        >
          <slot />
        </div>
      </div>

      <div
        v-if="$slots.aside"
        class="hidden shrink-0 text-muted md:block"
      >
        <slot name="aside" />
      </div>

      <div
        v-if="pills.length"
        class="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3"
      >
        <StatusPill
          v-for="pill in pills"
          :key="pill.label"
          v-bind="pill"
        />
      </div>

      <div
        v-if="$slots.button || actions"
        class="flex shrink-0 items-center gap-1"
      >
        <slot name="button" />

        <template v-if="actions">
          <UDropdownMenu
            v-if="actions.length > 1 || (menu && actions.length)"
            :items="menuItems"
            :content="{ align: 'end' }"
          >
            <UButton
              icon="i-lucide-ellipsis"
              color="neutral"
              variant="ghost"
              size="sm"
              :aria-label="`Actions for ${name}`"
            />
          </UDropdownMenu>

          <UTooltip
            v-else-if="actions[0]"
            :text="actions[0].label"
          >
            <UButton
              :icon="actions[0].icon"
              color="neutral"
              variant="ghost"
              size="sm"
              :aria-label="actions[0].label"
              @click.stop="actions[0]?.onSelect?.($event)"
            />
          </UTooltip>

          <span
            v-else
            class="w-7"
          />
        </template>

        <slot name="end" />
      </div>
    </div>

    <p
      v-if="error"
      class="mt-1.5 break-words text-error"
    >
      {{ error }}
    </p>

    <div
      v-if="$slots.line"
      class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-muted"
    >
      <slot name="line" />
    </div>
  </div>
</template>
