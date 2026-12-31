import { domainSchema } from '#shared/schemas/domain'

export default defineEventHandler(async (event) => {
  const result = await getValidatedQuery(event, domainSchema.safeParse)
  if (!result.success) {
    throw validationError(result.error)
  }

  const certificates = await db.query.certificates.findMany({ columns: { hostnames: true, expiresAt: true, managed: true } })
  return { covered: !!matchCertificate(certificates, result.data.hostname) }
})
