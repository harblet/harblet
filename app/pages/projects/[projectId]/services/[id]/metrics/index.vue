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
    samples: samples.map(({ time, ...pods }) => ({ time, ...Object.fromEntries(Object.entries(pods as Record<string, Record<Metric, number | null>>).map(([pod, values]) => [pod, values[key]])) })),
    series: [
      ...slots.value.flatMap((pod, slot) => {
        const instance = instances.find(instance => instance.pod === pod)
        const value = instance?.current?.[key]
        return instance ? [{ key: instance.pod, label: instanceLabel(instance), text: typeof value === 'number' ? format(value) : undefined, color: `var(--chart-series-${slot % 8 + 1})`, dashed: slot % 16 >= 8 }] : []
      }),
      ...instances.filter(instance => !instance.current).map(instance => ({ key: instance.pod, label: instanceLabel(instance), muted: true }))
    ]
  }
}

const instanceCharts = computed(() => instanceMetrics.value?.instances.length
  ? [
      { title: 'CPU', unit: 'percent' as const, ...instanceChart('cpu', formatPercent) },
      { title: 'Memory', unit: 'bytes' as const, ...instanceChart('memory', formatBytes) },
      { title: 'Network in', unit: 'bytes/s' as const, ...instanceChart('networkIn', formatRate) },
      { title: 'Network out', unit: 'bytes/s' as const, ...instanceChart('networkOut', formatRate) }
    ]
  : [])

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

    <div
      v-else-if="instanceCharts.length"
      class="grid gap-4 lg:grid-cols-2"
    >
      <MetricsChart
        v-for="chart in instanceCharts"
        :key="chart.title"
        v-bind="chart"
        lines
      />
    </div>

    <div
      v-else-if="metrics && instanceMetrics"
      class="grid gap-4 lg:grid-cols-3"
    >
      <MetricsChart
        title="CPU"
        unit="percent"
        :samples="metrics.samples"
        :series="[{ key: 'cpu', label: 'CPU', text: metrics.current ? `${formatPercent(metrics.current.cpu)} of ${formatCores(metrics.current.cores)} cores` : undefined }]"
      />
      <MetricsChart
        title="Memory"
        unit="bytes"
        :samples="metrics.samples"
        :series="[{ key: 'memory', label: 'Memory', text: metrics.current ? formatBytes(metrics.current.memory) : undefined }]"
      />
      <MetricsChart
        title="Network"
        unit="bytes/s"
        :samples="metrics.samples"
        :series="[
          { key: 'networkIn', label: 'In', text: formatRate(metrics.current?.networkIn) },
          { key: 'networkOut', label: 'Out', text: formatRate(metrics.current?.networkOut) }
        ]"
      />
    </div>
  </div>
</template>
