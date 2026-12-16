export default defineEventHandler(() => {
  return db.query.projects.findMany({
    orderBy: { name: 'asc' },
    with: {
      services: {
        columns: { id: true, name: true, type: true },
        orderBy: { name: 'asc' },
        with: {
          deployments: {
            columns: { status: true, createdAt: true },
            orderBy: { id: 'desc' },
            limit: 1
          }
        }
      }
    }
  })
})
