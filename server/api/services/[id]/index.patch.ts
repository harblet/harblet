import { eq } from 'drizzle-orm'
import { databaseSettingsSchema, gitSettingsSchema, isDatabase, serviceParamsSchema, serviceSettingsSchema } from '#shared/schemas/service'
import { services } from '../../../database/schema'

export default defineEventHandler(async (event) => {
  const params = await getValidatedRouterParams(event, serviceParamsSchema.safeParse)
  if (!params.success) {
    throw validationError(params.error)
  }

  const { id } = params.data
  const existing = await db.query.services.findFirst({ where: { id }, columns: { type: true }, with: { volumes: { columns: { id: true } } } })
  if (!existing) {
    throw createError({ statusCode: 404, message: 'Service not found.' })
  }

  if (isDatabase(existing.type)) {
    const result = await readValidatedBody(event, databaseSettingsSchema(existing.type).safeParse)
    if (!result.success) {
      throw validationError(result.error)
    }
    const { name, cpuLimit, memoryLimit } = result.data
    await db.update(services).set({ name, cpuLimit: cpuLimit ?? null, memoryLimit: memoryLimit ?? null }).where(eq(services.id, id))
    setResponseStatus(event, 204)
    return
  }

  let settings
  if (existing.type === 'git') {
    const result = await readValidatedBody(event, gitSettingsSchema.safeParse)
    if (!result.success) {
      throw validationError(result.error)
    }
    const { name, repository, gitConnectionId, branch, autoDeploy, rootDirectory, dockerfilePath, worker = false, port, healthCheckPath, startTimeout, cpuLimit, memoryLimit, instances } = result.data
    if (gitConnectionId && !await db.query.gitConnections.findFirst({ where: { id: gitConnectionId }, columns: { id: true } })) {
      const message = 'This Git connection was removed. Choose the repository again.'
      throw createError({ statusCode: 400, message, data: { errors: [{ name: 'repository', message }] } })
    }
    settings = { name, repository, gitConnectionId: gitConnectionId ?? null, branch, autoDeploy, rootDirectory: rootDirectory || null, dockerfilePath: dockerfilePath || null, worker, port: worker ? null : port ?? null, healthCheckPath: worker ? null : healthCheckPath || null, startTimeout, cpuLimit: cpuLimit ?? null, memoryLimit: memoryLimit ?? null, instances }
  } else {
    const result = await readValidatedBody(event, serviceSettingsSchema.safeParse)
    if (!result.success) {
      throw validationError(result.error)
    }
    const { name, image, worker = false, port, command, healthCheckPath, startTimeout, cpuLimit, memoryLimit, instances } = result.data
    settings = { name, image, worker, port: worker ? null : port ?? await imagePort(image), command: command || null, healthCheckPath: worker ? null : healthCheckPath || null, startTimeout, cpuLimit: cpuLimit ?? null, memoryLimit: memoryLimit ?? null, instances }
  }

  if (settings.worker && await db.query.domains.findFirst({ where: { serviceId: id }, columns: { id: true } })) {
    const message = 'Remove the service\'s domains before making it a worker.'
    throw createError({ statusCode: 409, message, data: { errors: [{ name: 'worker', message }] } })
  }
  if (settings.instances > 1 && existing.volumes.length) {
    const message = 'Remove the service\'s volumes to run more than one instance.'
    throw createError({ statusCode: 409, message, data: { errors: [{ name: 'instances', message }] } })
  }

  const [service] = await db.update(services)
    .set(settings)
    .where(eq(services.id, id))
    .returning({ id: services.id })
  if (!service) {
    throw createError({ statusCode: 404, message: 'Service not found.' })
  }

  setResponseStatus(event, 204)
})
