import { uploadParamsSchema } from '#shared/schemas/backup'

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)

  const result = await getValidatedRouterParams(event, uploadParamsSchema.safeParse)
  if (!result.success) {
    throw validationError(result.error)
  }

  const upload = findUpload(result.data.id)
  if (upload.received < upload.size) {
    throw createError({ statusCode: 409, message: 'The file isn\'t completely uploaded yet.' })
  }
  const dump = await detectDump(upload.path).catch(async (error) => {
    await deleteUpload(upload.id)
    throw error
  })

  const restore = await createUploadRestore(upload.serviceId, upload.name, user.id)
  takeUpload(upload)
  runUploadRestore(restore.id, dump)
  setResponseStatus(event, 201)
  return { id: restore.id }
})
