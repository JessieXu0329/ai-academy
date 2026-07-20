import { Router, Request, Response } from 'express'
import prisma from '../services/prisma'
import { optionalAuth, requireAuth } from '../middleware/auth'
import { AuthenticatedRequest } from '../types'

const router = Router()

// Free user daily limit tracker (in-memory)
const freeUserDailyViews: Map<string, { date: string; tutorialIds: Set<string> }> = new Map()

function getTodayString(): string {
  return new Date().toISOString().split('T')[0]
}

function checkFreeUserLimit(userId: string, tutorialId: string): boolean {
  const today = getTodayString()
  const record = freeUserDailyViews.get(userId)

  if (!record || record.date !== today) {
    freeUserDailyViews.set(userId, { date: today, tutorialIds: new Set([tutorialId]) })
    return true
  }

  if (record.tutorialIds.has(tutorialId)) return true
  if (record.tutorialIds.size >= 1) return false

  record.tutorialIds.add(tutorialId)
  return true
}

// GET /api/tutorials — list tutorials with filters
router.get('/', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { tag, type, difficulty, q } = req.query
  const tagStr = tag ? String(tag).trim() : ''
  const typeStr = type ? String(type).trim() : ''
  const qStr = q ? String(q).trim() : ''

  try {
    const where: any = { status: 'published' }

    if (difficulty) {
      where.difficulty = String(difficulty)
    }

    if (qStr) {
      where.OR = [
        { title: { contains: qStr, mode: 'insensitive' } },
        { description: { contains: qStr, mode: 'insensitive' } },
      ]
    }

    if (tagStr) {
      // Find tag first, then filter tutorials by tag relation
      const tagRecord = await prisma.tag.findFirst({
        where: { name: tagStr, type: typeStr || undefined },
      })

      if (!tagRecord) {
        return res.status(200).json([])
      }

      const relations = await prisma.tutorialTag.findMany({
        where: { tagId: tagRecord.id },
        select: { tutorialId: true },
      })

      const ids = relations.map(r => r.tutorialId)
      where.id = { in: ids }
    }

    const tutorials = await prisma.tutorial.findMany({
      where,
      include: {
        tags: {
          include: {
            tag: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return res.status(200).json(tutorials)
  } catch (err: any) {
    console.error('Fetch tutorials error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// GET /api/tutorials/:id — get single tutorial
router.get('/:id', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const tutorialId = req.params.id

  try {
    const tutorial = await prisma.tutorial.findFirst({
      where: { id: tutorialId, status: 'published' },
    })

    if (!tutorial) {
      return res.status(404).json({ error: '未找到该教程或教程已下线' })
    }

    // Check free user limit
    const isSubscribed = req.user?.isSubscribed === true
    if (!isSubscribed) {
      if (!req.user) {
        return res.status(403).json({
          error: '请先登录。免费用户每日限看 1 个教程，登录后可解锁今日额度。',
          requireLogin: true,
        })
      }

      if (!checkFreeUserLimit(req.user.userId, tutorialId)) {
        return res.status(402).json({
          error: '您已达到今日免费教程观看上限（1个/天）。订阅会员即可解锁全部内容！',
          limitReached: true,
        })
      }
    }

    // Increment view count
    await prisma.tutorial.update({
      where: { id: tutorialId },
      data: { viewCount: { increment: 1 } },
    }).catch(() => {})

    return res.status(200).json(tutorial)
  } catch (err: any) {
    console.error('Fetch tutorial detail error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// GET /api/tutorials/:id/related — get related tutorials by same scene tag
router.get('/:id/related', async (req: Request, res: Response) => {
  const tutorialId = req.params.id

  try {
    // Find scene tag of current tutorial
    const sceneRelation = await prisma.tutorialTag.findFirst({
      where: {
        tutorialId,
        tag: { type: 'scene' },
      },
      select: { tagId: true },
    })

    if (!sceneRelation) {
      return res.status(200).json([])
    }

    // Find other tutorials with same tag
    const relations = await prisma.tutorialTag.findMany({
      where: {
        tagId: sceneRelation.tagId,
        tutorialId: { not: tutorialId },
        tutorial: { status: 'published' },
      },
      select: {
        tutorial: {
          select: { id: true, title: true, duration: true, difficulty: true },
        },
      },
      take: 3,
    })

    const related = relations.map(r => r.tutorial)
    return res.status(200).json(related)
  } catch (err: any) {
    console.error('Fetch related tutorials error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// POST /api/tutorials/:id/feedback — submit tutorial feedback
router.post('/:id/feedback', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const tutorialId = req.params.id
  const { result } = req.body

  if (!result || !['done', 'stuck'].includes(result)) {
    return res.status(400).json({ error: '反馈类型无效' })
  }

  try {
    await prisma.tutorialFeedback.create({
      data: {
        tutorialId,
        userId: req.user?.userId || null,
        result,
      },
    })

    // If done, increment done_count
    if (result === 'done') {
      await prisma.tutorial.update({
        where: { id: tutorialId },
        data: { doneCount: { increment: 1 } },
      }).catch(() => {})
    }

    return res.status(200).json({ message: '反馈已提交' })
  } catch (err: any) {
    console.error('Submit feedback error:', err)
    return res.status(500).json({ error: '反馈提交失败' })
  }
})

export default router
