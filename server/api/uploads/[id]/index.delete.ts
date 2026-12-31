import { uploadParamsSchema } from '#shared/schemas/backup'

export default defineEventHandler(async (event) => {
  const result = await getValidatedRouterParams(event, uploadParamsSchema.safeParse)
  if (!result.success) {
    throw validationError(result.error)
  }

  await deleteUpload(result.data.id)
  setResponseStatus(event, 204)
})
