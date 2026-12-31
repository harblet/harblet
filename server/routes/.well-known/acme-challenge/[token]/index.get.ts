export default defineEventHandler((event) => {
  const response = challengeResponse(getRouterParam(event, 'token')!)
  if (!response) {
    throw createError({ statusCode: 404, message: 'Challenge not found.' })
  }
  setResponseHeader(event, 'content-type', 'text/plain')
  return response
})
