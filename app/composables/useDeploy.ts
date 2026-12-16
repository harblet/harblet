export function useDeploy() {
  const { projectId, id } = useRouter().currentRoute.value.params
  const toast = useToast()
  const { loading, withLoading } = useLoading()

  async function deploy() {
    try {
      await withLoading(async () => {
        await $fetch(`/api/services/${id}/deployments`, { method: 'POST' })
        await refreshNuxtData(`deployments-${id}`)
        await navigateTo(`/projects/${projectId}/services/${id}`)
      })
    } catch (e) {
      toast.add({ title: (e as { data?: { message?: string } }).data?.message ?? 'Deploying failed. Try again.', color: 'error' })
    }
  }

  return { deploy, deploying: loading }
}
