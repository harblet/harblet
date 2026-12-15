import { metricRanges } from '#shared/schemas/metric'

export const metricRangeItems = Object.keys(metricRanges).map(value => ({ label: value, value }))

export function formatPercent(value: number) {
  return `${value < 10 ? Number(value.toFixed(1)) : Math.round(value)}%`
}

export function formatRate(value?: number | null) {
  return typeof value === 'number' ? `${formatBytes(value)}/s` : undefined
}

export function metricLineStyle(index: number) {
  return { color: `var(--chart-series-${index % 8 + 1})`, dashed: index % 16 >= 8 }
}
