import { uploadParamsSchema, uploadPartSchema } from '#shared/schemas/backup'

export default defineEventHandler(async (event) => {
  const params = await getValidatedRouterParams(event, uploadParamsSchema.safeParse)
  if (!params.success) {
    throw validationError(params.error)
  }
  const query = await getValidatedQuery(event, uploadPartSchema.safeParse)
  if (!query.success) {
    throw validationError(query.error)
  }

  await writeUpload(findUpload(params.data.id), query.data.offset, Number(getRequestHeader(event, 'content-length')), event.node.req)
  setResponseStatus(event, 204)
})
