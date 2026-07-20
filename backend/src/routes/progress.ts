import { Router, Response } from 'express'
import { requireAuth } from '../middleware/auth'
import { AuthenticatedRequest } from '../types'
import prisma from '../services/prisma'

const router = Router()

// GET /api/progress — get user's completed and in-progress tutorials
router.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId

  try {
    const completed = await prisma.userProgress.findMany({
      where: { userId, status: 'completed' },
      select: { tutorialId: true, completedAt: true },
    })

    const inProgress = await prisma.userProgress.findMany({
      where: { userId, status: 'started' },
      select: { tutorialId: true },
    })

    return res.status(200).json({
      completed: completed.map(p => p.tutorialId),
      inProgress: inProgress.map(p => p.tutorialId),
    })
  } catch (err: any) {
    console.error('Fetch progress error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// POST /api/progress/start — mark tutorial as started
router.post('/start', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId
  const { tutorialId } = req.body

  if (!tutorialId) {
    return res.status(400).json({ error: '教程 ID 不能为空' })
  }

  try {
    await prisma.userProgress.upsert({
      where: { userId_tutorialId: { userId, tutorialId } },
      update: { status: 'started' },
      create: { userId, tutorialId, status: 'started' },
    })

    return res.status(200).json({ success: true })
  } catch (err: any) {
    console.error('Start tutorial error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// POST /api/progress/complete — mark tutorial as completed
router.post('/complete', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId
  const { tutorialId } = req.body

  if (!tutorialId) {
    return res.status(400).json({ error: '教程 ID 不能为空' })
  }

  try {
    await prisma.userProgress.upsert({
      where: { userId_tutorialId: { userId, tutorialId } },
      update: { status: 'completed', completedAt: new Date() },
      create: { userId, tutorialId, status: 'completed', completedAt: new Date() },
    })

    // Increment tutorial done_count
    await prisma.tutorial.update({
      where: { id: tutorialId },
      data: { doneCount: { increment: 1 } },
    }).catch(() => {})

    return res.status(200).json({ success: true })
  } catch (err: any) {
    console.error('Complete tutorial error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

export default router
