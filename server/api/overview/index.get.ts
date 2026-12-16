export default defineEventHandler(async () => {
  const deployments = await db.query.deployments.findMany({
    columns: { id: true, trigger: true, status: true, commitSha: true, commitMessage: true, image: true, createdAt: true, startedAt: true, finishedAt: true },
    orderBy: { id: 'desc' },
    limit: 10,
    with: {
      user: { columns: { id: true, name: true, image: true } },
      service: {
        columns: { id: true, name: true, type: true },
        with: { project: { columns: { id: true, name: true } } }
      }
    }
  })

  return { deployments }
})
