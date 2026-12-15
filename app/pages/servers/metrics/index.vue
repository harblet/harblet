<script setup lang="ts">
useHead({ title: 'Metrics' })

const range = ref('1h')
const { data: servers, error, refresh } = useLazyFetch('/api/metrics', { key: 'metrics', query: { range }, server: false })

type Server = NonNullable<typeof servers.value>[number]

function sizeText({ cores, memory, current }: Server) {
  return [
    `${formatCores(cores)} ${cores === 1 ? 'core' : 'cores'}`,
    `${formatGigabytes(memory)} GB memory`,
    ...(current ? [`${formatGigabytes(current.diskTotal)} GB disk`] : [])
  ].join(' · ')
}

function cpuText({ current }: Server) {
  return current ? formatPercent(current.cpu) : undefined
}

function memoryText({ current, memory }: Server) {
  return current ? `${formatGigabytes(current.memory)} of ${formatGigabytes(memory)} GB` : undefined
}

function diskText({ current }: Server) {
  return current ? `${formatGigabytes(current.disk)} of ${formatGigabytes(current.diskTotal)} GB` : undefined
}

function share(used?: number | null, total?: number) {
  return typeof used === 'number' && total ? used / total * 100 : undefined
}

function usage(server: Server) {
  const { current, memory } = server
  return [
    { label: 'CPU', text: cpuText(server), percent: current?.cpu },
    { label: 'Memory', text: memoryText(server), percent: share(current?.memory, memory) },
    { label: 'Disk', text: diskText(server), percent: share(current?.disk, current?.diskTotal) }
  ]
}

function serverChart(title: string, unit: 'percent' | 'bytes/s', value: (sample: Server['samples'][number], server: Server) => number | null | undefined, text: (server: Server) => string | undefined) {
  const list = servers.value ?? []
  return {
    title,
    unit,
    max: unit === 'percent' ? 100 : undefined,
    lines: true,
    samples: (list[0]?.samples ?? []).map(({ time }, index) => ({ time, ...Object.fromEntries(list.map(server => [server.name, value(server.samples[index]!, server)])) })),
    series: list.map((server, index) => ({ key: server.name, label: server.name, text: text(server), ...metricLineStyle(index) }))
  }
}

const charts = computed(() => [
  serverChart('CPU', 'percent', sample => sample.cpu, cpuText),
  serverChart('Memory', 'percent', (sample, { memory }) => share(sample.memory, memory), memoryText),
  serverChart('Disk', 'percent', (sample, { current }) => share(sample.disk, current?.diskTotal), diskText),
  serverChart('Network in', 'bytes/s', sample => sample.networkIn, ({ current }) => formatRate(current?.networkIn)),
  serverChart('Network out', 'bytes/s', sample => sample.networkOut, ({ current }) => formatRate(current?.networkOut))
])

onMounted(() => {
  const timer = setInterval(() => refresh({ dedupe: 'defer' }), 5000)
  onBeforeUnmount(() => clearInterval(timer))
})
</script>

<template>
  <PageFrame
    title="Servers"
    :tabs="serversTabs"
  >
    <UTabs
      v-model="range"
      :items="metricRangeItems"
      :content="false"
      size="xs"
      class="-mb-2 self-end"
    />

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      title="Loading the metrics failed"
      :description="error.data?.message"
    />

    <template v-else-if="servers?.length">
      <PageGroup title="Now">
        <div
          v-for="server in servers"
          :key="server.name"
          class="grid grid-cols-2 items-center gap-x-6 gap-y-3 px-4 py-3 text-sm sm:grid-cols-4 xl:grid-cols-[minmax(0,1fr)_6rem_8.5rem_8.5rem_7.5rem]"
        >
          <div class="col-span-full flex min-w-0 items-center gap-3 xl:col-span-1">
            <UIcon
              name="i-lucide-server"
              class="size-5 shrink-0 text-muted"
            />
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="truncate font-medium text-highlighted">{{ server.name }}</span>
                <StatusPill v-bind="serverStatus(server)" />
              </div>
              <div class="truncate text-muted">
                {{ sizeText(server) }}
              </div>
            </div>
          </div>

          <div
            v-for="metric in usage(server)"
            :key="metric.label"
            class="min-w-0"
          >
            <div class="text-xs text-muted">
              {{ metric.label }}
            </div>
            <div class="truncate text-highlighted tabular-nums">
              {{ metric.text ?? '–' }}
            </div>
            <UProgress
              v-if="metric.percent !== undefined"
              :model-value="Math.min(metric.percent, 100)"
              size="2xs"
              class="mt-1"
            />
          </div>

          <div class="min-w-0">
            <div class="text-xs text-muted">
              Network
            </div>
            <template v-if="server.current">
              <div class="truncate text-highlighted tabular-nums">
                {{ formatRate(server.current.networkIn) ?? '–' }} in
              </div>
              <div class="truncate text-xs text-muted tabular-nums">
                {{ formatRate(server.current.networkOut) ?? '–' }} out
              </div>
            </template>
            <div
              v-else
              class="text-highlighted"
            >
              –
            </div>
          </div>
        </div>
      </PageGroup>

      <PageGroup title="Over time">
        <MetricsChart
          v-for="chart in charts"
          :key="chart.title"
          v-bind="chart"
        />
      </PageGroup>
    </template>
  </PageFrame>
</template>
