<script setup lang="ts">
const props = defineProps<{
  id: string
  error?: string | null
}>()

const { data: details, refresh } = useFetch(`/api/deployments/${props.id}`, { key: `deployment-${props.id}` })

watch(() => !details.value || isActiveDeployment(details.value.status), (value, _, onCleanup) => {
  if (!value || import.meta.server) {
    return
  }
  const timer = setInterval(() => refresh({ dedupe: 'defer' }), 1000)
  onCleanup(() => clearInterval(timer))
}, { immediate: true })

useAutoScroll(useTemplateRef('buildLogs'))
useAutoScroll(useTemplateRef('deployLogs'))
</script>

<template>
  <div class="flex flex-col gap-3 px-4 py-3 text-sm">
    <p
      v-if="error"
      class="break-words text-error"
    >
      {{ error }}
    </p>

    <p
      v-if="!details"
      class="text-muted"
    >
      Loading…
    </p>
    <template v-else>
      <template v-if="details.buildLogs">
        <p class="font-medium text-highlighted">
          Build
        </p>
        <pre
          ref="buildLogs"
          class="max-h-96 overflow-auto rounded-md border border-default bg-default p-3 font-mono text-xs text-default whitespace-pre-wrap break-words"
        >{{ details.buildLogs }}</pre>
      </template>
      <template v-if="details.logs">
        <p
          v-if="details.buildLogs"
          class="font-medium text-highlighted"
        >
          Deploy
        </p>
        <pre
          ref="deployLogs"
          class="max-h-96 overflow-auto rounded-md border border-default bg-default p-3 font-mono text-xs text-default whitespace-pre-wrap break-words"
        >{{ details.logs }}</pre>
      </template>
      <p
        v-else-if="!details.buildLogs"
        class="text-muted"
      >
        No events yet.
      </p>
    </template>
  </div>
</template>
