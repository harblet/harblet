export default defineEventHandler(async (event) => {
  const version = await startUpdate()
  setResponseStatus(event, 202)
  return { version }
})
