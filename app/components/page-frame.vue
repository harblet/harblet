<script setup lang="ts">
defineProps<{
  title?: string
  path?: { label?: string, to: string }[]
  tabs?: { label: string, to: string, exact?: boolean }[]
}>()

const router = useRouter()
const fill = computed(() => router.currentRoute.value.meta.fill === true)

function active(tab: { to: string, exact?: boolean }) {
  const current = router.currentRoute.value.path
  return tab.exact ? current === tab.to : current.startsWith(tab.to)
}
</script>

<template>
  <UDashboardPanel>
    <UDashboardNavbar
      class="lg:hidden"
      :ui="{ root: 'h-12' }"
    />

    <div class="flex-1 overflow-y-auto">
      <div
        class="mx-auto flex w-full max-w-5xl flex-col px-4 sm:px-6"
        :class="fill ? 'h-full' : 'min-h-full'"
      >
        <header class="pt-10 pb-6">
          <nav
            v-if="path?.length"
            class="mb-1.5 flex items-center gap-1.5 text-sm text-muted"
          >
            <template
              v-for="parent in path"
              :key="parent.to"
            >
              <NuxtLink
                :to="parent.to"
                class="truncate hover:text-default"
              >
                {{ parent.label }}
              </NuxtLink>
              <span class="text-dimmed">/</span>
            </template>
          </nav>

          <div class="flex items-center justify-between gap-4">
            <div class="flex min-w-0 items-center gap-3">
              <h1 class="truncate text-2xl font-semibold tracking-tight text-highlighted">
                {{ title }}
              </h1>
              <slot name="badge" />
            </div>

            <div
              v-if="$slots.action"
              class="flex shrink-0 items-center"
            >
              <slot name="action" />
            </div>
          </div>

          <div
            v-if="$slots.meta"
            class="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted"
          >
            <slot name="meta" />
          </div>
        </header>

        <nav
          v-if="tabs?.length"
          class="mb-6 flex shrink-0 gap-6 overflow-x-auto shadow-[inset_0_-1px_0_var(--ui-border)]"
        >
          <NuxtLink
            v-for="tab in tabs"
            :key="tab.to"
            :to="tab.to"
            class="border-b-2 pb-3 text-sm whitespace-nowrap transition-colors"
            :class="active(tab) ? 'border-inverted font-medium text-highlighted' : 'border-transparent text-muted hover:text-default'"
          >
            {{ tab.label }}
          </NuxtLink>
        </nav>

        <div
          class="flex flex-1 flex-col gap-6"
          :class="fill ? 'min-h-[32rem] pb-6' : 'pb-24'"
        >
          <slot />
        </div>
      </div>
    </div>
  </UDashboardPanel>
</template>
