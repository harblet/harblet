import { projectParamsSchema } from '#shared/schemas/project'

export default defineEventHandler(async (event) => {
  const result = await getValidatedRouterParams(event, projectParamsSchema.safeParse)
  if (!result.success) {
    throw validationError(result.error)
  }

  const project = await db.query.projects.findFirst({
    where: { id: result.data.id },
    columns: { namespace: true },
    with: { services: { columns: { id: true, hostname: true } } }
  })

  if (!project) {
    throw createError({ statusCode: 404, message: 'Project not found.' })
  }

  return listProjectInstances(project.namespace, project.services)
})
