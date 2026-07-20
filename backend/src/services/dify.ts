import prisma from './prisma'

// In-memory fallback for demand gaps (if DB is unavailable)
export const localDemandGaps: { query: string; count: number; lastRequested: Date }[] = []

export async function recordDemandGap(query: string) {
  const normalizedQuery = query.trim().substring(0, 200)
  if (!normalizedQuery) return

  try {
    const existing = await prisma.demandGap.findFirst({
      where: { query: normalizedQuery },
    })

    if (existing) {
      await prisma.demandGap.update({
        where: { id: existing.id },
        data: { count: existing.count + 1, updatedAt: new Date() },
      })
    } else {
      await prisma.demandGap.create({
        data: { query: normalizedQuery, count: 1 },
      })
    }
  } catch (err) {
    console.warn('Failed to record demand gap to DB, falling back to memory:', err)

    const localIndex = localDemandGaps.findIndex(g => g.query.toLowerCase() === normalizedQuery.toLowerCase())
    if (localIndex > -1) {
      localDemandGaps[localIndex].count += 1
      localDemandGaps[localIndex].lastRequested = new Date()
    } else {
      localDemandGaps.push({ query: normalizedQuery, count: 1, lastRequested: new Date() })
    }
  }
}
