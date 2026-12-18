import { projectParamsSchema } from '#shared/schemas/project'
import { databaseEngines, isDatabase } from '#shared/schemas/service'

export default defineEventHandler(async (event) => {
  const result = await getValidatedRouterParams(event, projectParamsSchema.safeParse)
  if (!result.success) {
    throw validationError(result.error)
  }
  const { id } = result.data

  const [project, deployed] = await Promise.all([
    db.query.projects.findFirst({
      where: { id },
      columns: { id: true },
      with: {
        services: {
          orderBy: { name: 'asc' },
          columns: { databasePassword: false },
          with: {
            deployments: {
              columns: { id: true, status: true, finishedAt: true },
              orderBy: { id: 'desc' },
              limit: 1
            },
            domains: {
              columns: { id: true, hostname: true },
              orderBy: { hostname: 'asc' }
            }
          }
        }
      }
    }),
    db.query.services.findMany({
      where: { projectId: id },
      columns: { id: true },
      with: { deployments: { where: { status: 'succeeded' }, orderBy: { id: 'desc' }, limit: 1, columns: { port: true } } }
    })
  ])

  if (!project) {
    throw createError({ statusCode: 404, message: 'Project not found.' })
  }

  const ports = new Map(deployed.map(service => [service.id, service.deployments[0]?.port ?? null]))
  return project.services.map(service => ({
    ...service,
    internalPort: isDatabase(service.type) ? databaseEngines[service.type].port : service.worker ? null : ports.get(service.id) ?? null
  }))
})
