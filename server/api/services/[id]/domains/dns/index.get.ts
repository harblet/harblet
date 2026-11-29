import { serviceParamsSchema } from '#shared/schemas/service'

export default defineEventHandler(async (event) => {
  const result = await getValidatedRouterParams(event, serviceParamsSchema.safeParse)
  if (!result.success) {
    throw validationError(result.error)
  }

  const service = await db.query.services.findFirst({
    where: { id: result.data.id },
    columns: { id: true },
    with: { domains: { columns: { id: true, hostname: true } } }
  })
  if (!service) {
    throw createError({ statusCode: 404, message: 'Service not found.' })
  }

  const address = await serverAddress()
  return Object.fromEntries(await Promise.all(service.domains.map(async domain => [domain.id, await checkDns(domain.hostname, address)] as const)))
})
