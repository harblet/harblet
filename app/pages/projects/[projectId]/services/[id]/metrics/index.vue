<script setup lang="ts">
type Metric = 'cpu' | 'memory' | 'networkIn' | 'networkOut'

const router = useRouter()
const id = computed(() => router.currentRoute.value.params.id as string)
const range = ref('1h')
const { data: metrics, error, refresh } = useLazyFetch(`/api/services/${id.value}/metrics`, { key: `metrics-${id.value}`, query: { range }, server: false })
const { data: instanceMetrics, error: instancesError, refresh: refreshInstances } = useLazyFetch(`/api/services/${id.value}/metrics/instances`, { key: `instance-metrics-${id.value}`, query: { range }, server: false })
const slots = ref<(string | undefined)[]>([])

watch(instanceMetrics, (value) => {
  const pods = (value?.instances ?? []).flatMap(instance => instance.current ? [instance.pod] : [])
  const next = slots.value.map(pod => pod && pods.includes(pod) ? pod : undefined)
  for (const pod of pods) {
    if (!next.includes(pod)) {
      const free = next.indexOf(undefined)
      next[free === -1 ? next.length : free] = pod
    }
  }
  slots.value = next
}, { immediate: true })

function instanceChart(key: Metric, format: (value: number) => string | undefined) {
  const { instances, samples } = instanceMetrics.value!
  return {
    lines: true,
    samples: samples.map(({ time, ...pods }) => ({ time, ...Object.fromEntries(Object.entries(pods as Record<string, Record<Metric, number | null>>).map(([pod, values]) => [pod, values[key]])) })),
    series: [
      ...slots.value.flatMap((pod, slot) => {
        const instance = instances.find(instance => instance.pod === pod)
        const value = instance?.current?.[key]
        return instance ? [{ key: instance.pod, label: instanceLabel(instance), text: typeof value === 'number' ? format(value) : undefined, ...metricLineStyle(slot) }] : []
      }),
      ...instances.filter(instance => !instance.current).map(instance => ({ key: instance.pod, label: instanceLabel(instance), muted: true }))
    ]
  }
}

const charts = computed(() => {
  if (instanceMetrics.value?.instances.length) {
    return [
      { title: 'CPU', unit: 'percent' as const, ...instanceChart('cpu', formatPercent) },
      { title: 'Memory', unit: 'bytes' as const, ...instanceChart('memory', formatBytes) },
      { title: 'Network in', unit: 'bytes/s' as const, ...instanceChart('networkIn', formatRate) },
      { title: 'Network out', unit: 'bytes/s' as const, ...instanceChart('networkOut', formatRate) }
    ]
  }
  if (!metrics.value || !instanceMetrics.value) {
    return []
  }
  const { current, samples } = metrics.value
  return [
    { title: 'CPU', unit: 'percent' as const, samples, series: [{ key: 'cpu', label: 'CPU', text: current ? `${formatPercent(current.cpu)} of ${formatCores(current.cores)} cores` : undefined }] },
    { title: 'Memory', unit: 'bytes' as const, samples, series: [{ key: 'memory', label: 'Memory', text: current ? formatBytes(current.memory) : undefined }] },
    { title: 'Network', unit: 'bytes/s' as const, samples, series: [{ key: 'networkIn', label: 'In', text: formatRate(current?.networkIn) }, { key: 'networkOut', label: 'Out', text: formatRate(current?.networkOut) }] }
  ]
})

onMounted(() => {
  const timer = setInterval(() => {
    refresh({ dedupe: 'defer' })
    refreshInstances({ dedupe: 'defer' })
  }, 5000)
  onBeforeUnmount(() => clearInterval(timer))
})
</script>

<template>
  <div class="flex flex-col gap-4">
    <UTabs
      v-model="range"
      :items="metricRangeItems"
      :content="false"
      size="xs"
      class="self-end"
    />

    <UAlert
      v-if="error || instancesError"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      title="Loading the metrics failed"
      :description="(error ?? instancesError)?.data?.message"
    />

    <PageGroup v-else-if="charts.length">
      <MetricsChart
        v-for="chart in charts"
        :key="chart.title"
        v-bind="chart"
      />
    </PageGroup>
  </div>
</template>
