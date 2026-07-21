import { Router, Response } from 'express'
import { requireAuth, requireAdmin } from '../middleware/auth'
import { AuthenticatedRequest } from '../types'
import prisma from '../services/prisma'

const router = Router()

// GET /api/admin/tags — list all tags
router.get('/tags', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const tags = await prisma.tag.findMany({ orderBy: { sortOrder: 'asc' } })
  return res.status(200).json(tags)
})

// POST /api/admin/tags — create tag
router.post('/tags', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { name, type, icon, description, category, parentId, sortOrder, url } = req.body
  if (!name || !type) {
    return res.status(400).json({ error: '名称和类型为必填项' })
  }
  if (!['scene', 'tool', 'role', 'overseas'].includes(type)) {
    return res.status(400).json({ error: '无效的标签类型，可选值：scene, tool, role, overseas' })
  }
  try {
    const tag = await prisma.tag.create({
      data: {
        name,
        type,
        icon: icon || null,
        description: description || null,
        category: category || null,
        parentId: parentId || null,
        sortOrder: Number(sortOrder) || 0,
        url: url || null,
      },
    })
    return res.status(201).json(tag)
  } catch (err: any) {
    console.error('Admin create tag error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// PUT /api/admin/tags/:id — update tag
router.put('/tags/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { name, type, icon, description, category, parentId, sortOrder, url } = req.body
  if (type && !['scene', 'tool', 'role'].includes(type)) {
    return res.status(400).json({ error: '无效的标签类型，可选值：scene, tool, role' })
  }
  try {
    const data: any = {}
    if (name !== undefined) data.name = name
    if (type !== undefined) data.type = type
    if (icon !== undefined) data.icon = icon
    if (description !== undefined) data.description = description
    if (category !== undefined) data.category = category
    if (parentId !== undefined) data.parentId = parentId
    if (sortOrder !== undefined) data.sortOrder = Number(sortOrder)
    if (url !== undefined) data.url = url

    const tag = await prisma.tag.update({
      where: { id: req.params.id },
      data,
    })
    return res.status(200).json(tag)
  } catch (err: any) {
    if (err.code === 'P2025') return res.status(404).json({ error: '标签不存在' })
    console.error('Admin update tag error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// DELETE /api/admin/tags/:id — delete tag
router.delete('/tags/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await prisma.tag.delete({ where: { id: req.params.id } })
    return res.status(200).json({ success: true })
  } catch (err: any) {
    if (err.code === 'P2025') return res.status(404).json({ error: '标签不存在' })
    console.error('Admin delete tag error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// GET /api/admin/demands — list demand gaps (F16)
router.get('/demands', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const demands = await prisma.demandGap.findMany({
      orderBy: { count: 'desc' },
    })
    return res.status(200).json(demands)
  } catch (err: any) {
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// GET /api/admin/feedback — list user feedback (F17)
router.get('/feedback', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const feedback = await prisma.tutorialFeedback.findMany({
      include: { tutorial: { select: { title: true } } },
      orderBy: { createdAt: 'desc' },
    })
    return res.status(200).json(feedback)
  } catch (err: any) {
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// POST /api/admin/tutorials — create tutorial (F15)
router.post('/tutorials', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const {
    title, description, duration, difficulty, status,
    toolName, toolUrl, videoUrl, pdfUrl, imageUrl, content, steps, prompt, tagIds,
  } = req.body

  if (!title) {
    return res.status(400).json({ error: '标题为必填项' })
  }

  try {
    const tutorial = await prisma.tutorial.create({
      data: {
        title,
        description,
        duration: Number(duration) || 5,
        difficulty: difficulty || 'L1',
        status: status || 'published',
        toolName,
        toolUrl,
        videoUrl,
        pdfUrl,
        imageUrl,
        content: content || null,
        steps: steps || null,
        prompt: prompt || null,
      },
    })

    if (tagIds && Array.isArray(tagIds) && tagIds.length > 0) {
      await prisma.tutorialTag.createMany({
        data: tagIds.map((tagId: string) => ({ tutorialId: tutorial.id, tagId })),
      })
    }

    return res.status(201).json(tutorial)
  } catch (err: any) {
    console.error('Admin create tutorial error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// PUT /api/admin/tutorials/:id — update tutorial
router.put('/tutorials/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const tutorialId = req.params.id
  const { tagIds, ...fieldsToUpdate } = req.body

  try {
    const tutorial = await prisma.tutorial.update({
      where: { id: tutorialId },
      data: fieldsToUpdate,
    })

    if (tagIds && Array.isArray(tagIds)) {
      await prisma.tutorialTag.deleteMany({ where: { tutorialId } })
      if (tagIds.length > 0) {
        await prisma.tutorialTag.createMany({
          data: tagIds.map((tagId: string) => ({ tutorialId, tagId })),
        })
      }
    }

    return res.status(200).json(tutorial)
  } catch (err: any) {
    console.error('Admin edit tutorial error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// DELETE /api/admin/tutorials/:id — delete tutorial
router.delete('/tutorials/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await prisma.tutorial.delete({ where: { id: req.params.id } })
    return res.status(200).json({ success: true })
  } catch (err: any) {
    if (err.code === 'P2025') return res.status(404).json({ error: '教程不存在' })
    console.error('Admin delete tutorial error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// GET /api/admin/dashboard-stats — get dashboard metrics
router.get('/dashboard-stats', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const totalUsersNow = await prisma.user.count({
      where: {
        AND: [
          { phone: { not: null } },
          { phone: { not: "" } }
        ]
      }
    })

    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

    const totalUsersSevenDaysAgo = await prisma.user.count({
      where: {
        AND: [
          { phone: { not: null } },
          { phone: { not: "" } }
        ],
        createdAt: {
          lt: sevenDaysAgo
        }
      }
    })

    let userGrowthRate = 0
    if (totalUsersSevenDaysAgo > 0) {
      userGrowthRate = ((totalUsersNow - totalUsersSevenDaysAgo) / totalUsersSevenDaysAgo) * 100
    } else if (totalUsersNow > 0) {
      userGrowthRate = 100
    }

    // User growth trend (last 30 days) - only for users with phone
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

    const users = await prisma.user.findMany({
      where: {
        AND: [
          { phone: { not: null } },
          { phone: { not: "" } }
        ],
        createdAt: {
          gte: thirtyDaysAgo
        }
      },
      select: {
        createdAt: true
      },
      orderBy: {
        createdAt: 'asc'
      }
    })

    // Group by date
    const growthMap: Record<string, number> = {}
    for (let i = 29; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const dateStr = d.toISOString().split('T')[0]
      growthMap[dateStr] = 0
    }

    users.forEach(u => {
      const dateStr = u.createdAt.toISOString().split('T')[0]
      if (growthMap[dateStr] !== undefined) {
        growthMap[dateStr]++
      }
    })

    const growth = Object.entries(growthMap).map(([date, count]) => ({ date, count }))

    return res.status(200).json({
      totalUsers: totalUsersNow,
      userGrowthRate: parseFloat(userGrowthRate.toFixed(1)),
      growth
    })
  } catch (err: any) {
    console.error('Admin stats error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// GET /api/admin/users — list all users
router.get('/users', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' }
    })
    return res.status(200).json(users)
  } catch (err: any) {
    console.error('Admin list users error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// GET /api/admin/tutorials — list all tutorials (including drafts) for admin
router.get('/tutorials', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const tutorials = await prisma.tutorial.findMany({
      include: {
        tags: true
      },
      orderBy: { createdAt: 'desc' }
    })
    return res.status(200).json(tutorials)
  } catch (err: any) {
    console.error('Admin list tutorials error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// PUT /api/admin/users/:id/role — change user role
router.put('/users/:id/role', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { role } = req.body
  if (!role || !['free', 'vip', 'admin'].includes(role)) {
    return res.status(400).json({ error: '无效的用户角色' })
  }
  try {
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { role }
    })
    return res.status(200).json(user)
  } catch (err: any) {
    console.error('Admin update user role error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

export default router
