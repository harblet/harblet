import { domainSchema } from '#shared/schemas/domain'

export function useCertificateHint(value: () => string) {
  const uncovered = ref<string>()

  watch(value, (_, __, onCleanup) => {
    uncovered.value = undefined
    const { data } = domainSchema.safeParse({ hostname: value() })
    if (!data) {
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      const result = await $fetch('/api/domains/coverage', { query: data, signal: controller.signal }).catch(() => undefined)
      if (result && !result.covered && !controller.signal.aborted) {
        uncovered.value = data.hostname
      }
    }, 300)
    onCleanup(() => {
      clearTimeout(timer)
      controller.abort()
    })
  })

  return computed(() => uncovered.value && `No certificate covers ${uncovered.value} yet, so Harblet gets one from Let's Encrypt.`)
}
