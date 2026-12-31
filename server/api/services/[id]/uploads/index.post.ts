import { uploadSchema } from '#shared/schemas/backup'
import { serviceParamsSchema } from '#shared/schemas/service'

export default defineEventHandler(async (event) => {
  const params = await getValidatedRouterParams(event, serviceParamsSchema.safeParse)
  if (!params.success) {
    throw validationError(params.error)
  }
  const result = await readValidatedBody(event, uploadSchema.safeParse)
  if (!result.success) {
    throw validationError(result.error)
  }

  const service = await db.query.services.findFirst({
    where: { id: params.data.id, type: 'postgres' },
    columns: { id: true, hostname: true },
    with: { project: { columns: { namespace: true } } }
  })
  if (!service) {
    throw createError({ statusCode: 404, message: 'PostgreSQL database not found.' })
  }
  const instances = await listInstances(service.project.namespace, service.hostname)
  if (!instances.some(instance => instance.state === 'running')) {
    throw createError({ statusCode: 409, message: 'The database isn\'t running. Deploy it, then try again.' })
  }

  const id = await createUpload(service.id, result.data.name, result.data.size)
  setResponseStatus(event, 201)
  return { id }
})
