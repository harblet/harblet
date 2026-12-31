import { domainParamsSchema } from '#shared/schemas/domain'

export default defineEventHandler(async (event) => {
  const result = await getValidatedRouterParams(event, domainParamsSchema.safeParse)
  if (!result.success) {
    throw validationError(result.error)
  }

  const domain = await db.query.domains.findFirst({ where: { id: result.data.id }, columns: { hostname: true } })
  if (!domain) {
    throw createError({ statusCode: 404, message: 'Domain not found.' })
  }

  await requestDueCertificate(domain.hostname)
  setResponseStatus(event, 204)
})
