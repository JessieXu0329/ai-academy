import { Router, Response } from 'express'
import { requireAuth, requireAdmin } from '../middleware/auth'
import { AuthenticatedRequest } from '../types'
import prisma from '../services/prisma'
import fs from 'fs'
import path from 'path'

const router = Router()
const sceneGalleryFilePath = path.resolve(__dirname, '../../uploads/scene_gallery.json')
const podcastsFilePath = path.resolve(__dirname, '../../uploads/podcasts.json')

router.get('/podcasts', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  try {
    if (!fs.existsSync(podcastsFilePath)) return res.status(200).json([])
    const data = JSON.parse(fs.readFileSync(podcastsFilePath, 'utf-8'))
    return res.status(200).json(Array.isArray(data) ? data : [])
  } catch {
    return res.status(200).json([])
  }
})

router.put('/podcasts', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const podcasts = Array.isArray(req.body?.podcasts) ? req.body.podcasts : null
  if (!podcasts) return res.status(400).json({ error: '播客列表格式错误' })

  const now = new Date().toISOString()
  const normalized = podcasts.map((item: any, index: number) => ({
    id: String(item.id || `${Date.now()}-${index}`),
    title: String(item.title || '').trim(),
    description: String(item.description || '').trim(),
    audioUrl: String(item.audioUrl || '').trim(),
    createdAt: String(item.createdAt || now),
    sortOrder: index,
  })).filter((item: any) => item.title && item.audioUrl)

  try {
    fs.mkdirSync(path.dirname(podcastsFilePath), { recursive: true })
    fs.writeFileSync(podcastsFilePath, JSON.stringify(normalized, null, 2), 'utf-8')
    return res.status(200).json(normalized)
  } catch {
    return res.status(500).json({ error: '播客内容保存失败' })
  }
})

router.get('/scene-gallery', requireAuth, requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
  try {
    if (!fs.existsSync(sceneGalleryFilePath)) return res.status(200).json([])
    const data = JSON.parse(fs.readFileSync(sceneGalleryFilePath, 'utf-8'))
    return res.status(200).json(Array.isArray(data) ? data : [])
  } catch {
    return res.status(200).json([])
  }
})

router.put('/scene-gallery', requireAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
  const images = Array.isArray(req.body?.images) ? req.body.images : null
  if (!images) return res.status(400).json({ error: '图片列表格式错误' })
  const normalized = images.map((item: any, index: number) => ({
    id: String(item.id || `${Date.now()}-${index}`),
    title: String(item.title || ''),
    url: String(item.url || ''),
    sortOrder: index,
  })).filter((item: any) => item.url)
  try {
    fs.mkdirSync(path.dirname(sceneGalleryFilePath), { recursive: true })
    fs.writeFileSync(sceneGalleryFilePath, JSON.stringify(normalized, null, 2), 'utf-8')
    return res.status(200).json(normalized)
  } catch {
    return res.status(500).json({ error: '场景图片保存失败' })
  }
})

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

// PUT /api/admin/tags/reorder — atomically persist the complete tool order.
router.put('/tags/reorder', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : []
  if (!ids.length || new Set(ids).size !== ids.length) {
    return res.status(400).json({ error: '排序列表不能为空或包含重复项' })
  }

  try {
    const tools = await prisma.tag.findMany({
      where: { type: 'tool' },
      select: { id: true },
    })
    const toolIds = new Set(tools.map((tool) => tool.id))
    if (tools.length !== ids.length || ids.some((id: string) => !toolIds.has(id))) {
      return res.status(400).json({ error: '请提交完整且有效的 AI 工具排序列表' })
    }

    await prisma.$transaction(ids.map((id: string, index: number) => (
      prisma.tag.update({ where: { id }, data: { sortOrder: index } })
    )))
    const ordered = await prisma.tag.findMany({ where: { type: 'tool' }, orderBy: { sortOrder: 'asc' } })
    return res.status(200).json(ordered)
  } catch (err: any) {
    console.error('Admin reorder tags error:', err)
    return res.status(500).json({ error: 'AI 工具排序保存失败' })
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
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'desc' }
      ]
    })
    return res.status(200).json(tutorials)
  } catch (err: any) {
    console.error('Admin list tutorials error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// PUT /api/admin/tutorials/reorder — atomically persist the complete tutorial order.
router.put('/tutorials/reorder', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : []
  if (!ids.length || new Set(ids).size !== ids.length) {
    return res.status(400).json({ error: '排序列表不能为空或包含重复项' })
  }

  try {
    const dbTutorials = await prisma.tutorial.findMany({
      select: { id: true }
    })
    const dbTutorialIds = new Set(dbTutorials.map(t => t.id))
    if (dbTutorials.length !== ids.length || ids.some((id: string) => !dbTutorialIds.has(id))) {
      return res.status(400).json({ error: '请提交完整且有效的教程排序列表' })
    }

    await prisma.$transaction(ids.map((id: string, index: number) => (
      prisma.tutorial.update({ where: { id }, data: { sortOrder: index } })
    )))

    const ordered = await prisma.tutorial.findMany({
      include: { tags: true },
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'desc' }
      ]
    })
    return res.status(200).json(ordered)
  } catch (err: any) {
    console.error('Admin reorder tutorials error:', err)
    return res.status(500).json({ error: '教程排序保存失败' })
  }
})

// PUT /api/admin/users/:id/role — change user role
router.put('/users/:id/role', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { role } = req.body
  if (!role || !['free', 'vip', 'admin'].includes(role)) {
    return res.status(400).json({ error: '无效的用户角色' })
  }
  try {
    let isSubscribed = false
    let subscriptionPlan = null
    let subscriptionExpiresAt = null

    if (role === 'vip' || role === 'admin') {
      isSubscribed = true
      subscriptionPlan = role === 'vip' ? 'yearly' : 'admin'
      subscriptionExpiresAt = new Date('2099-12-31T23:59:59.000Z')
    }

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: {
        role,
        isSubscribed,
        subscriptionPlan,
        subscriptionExpiresAt
      }
    })
    return res.status(200).json(user)
  } catch (err: any) {
    console.error('Admin update user role error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// ─── AI Knowledge Base Admin Management Routes ────────────────

// GET /api/admin/knowledge — list knowledge docs
router.get('/knowledge', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const docs = await prisma.knowledgeDoc.findMany({
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'desc' }
      ],
    })
    return res.status(200).json(docs)
  } catch (err: any) {
    console.error('Admin list knowledge docs error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// PUT /api/admin/knowledge/reorder — atomically persist the complete knowledge documents order.
router.put('/knowledge/reorder', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : []
  if (!ids.length || new Set(ids).size !== ids.length) {
    return res.status(400).json({ error: '排序列表不能为空或包含重复项' })
  }

  try {
    const dbDocs = await prisma.knowledgeDoc.findMany({
      select: { id: true }
    })
    const dbDocIds = new Set(dbDocs.map(d => d.id))
    if (dbDocs.length !== ids.length || ids.some((id: string) => !dbDocIds.has(id))) {
      return res.status(400).json({ error: '请提交完整且有效的知识库文档排序列表' })
    }

    await prisma.$transaction(ids.map((id: string, index: number) => (
      prisma.knowledgeDoc.update({ where: { id }, data: { sortOrder: index } })
    )))

    const ordered = await prisma.knowledgeDoc.findMany({
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'desc' }
      ]
    })
    return res.status(200).json(ordered)
  } catch (err: any) {
    console.error('Admin reorder knowledge docs error:', err)
    return res.status(500).json({ error: '知识库文档排序保存失败' })
  }
})

// POST /api/admin/knowledge — create knowledge doc
router.post('/knowledge', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { title, description, content, category, tags, status } = req.body

  if (!title) {
    return res.status(400).json({ error: '标题为必填项' })
  }

  try {
    const doc = await prisma.knowledgeDoc.create({
      data: {
        title,
        description: description || null,
        content: content || null,
        category: category || '通用',
        tags: Array.isArray(tags) ? tags : [],
        status: status || 'published',
      },
    })
    return res.status(201).json(doc)
  } catch (err: any) {
    console.error('Admin create knowledge doc error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// PUT /api/admin/knowledge/:id — update knowledge doc
router.put('/knowledge/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { title, description, content, category, tags, status } = req.body

  try {
    const data: any = {}
    if (title !== undefined) data.title = title
    if (description !== undefined) data.description = description
    if (content !== undefined) data.content = content
    if (category !== undefined) data.category = category
    if (tags !== undefined) data.tags = Array.isArray(tags) ? tags : []
    if (status !== undefined) data.status = status

    const doc = await prisma.knowledgeDoc.update({
      where: { id: req.params.id },
      data,
    })
    return res.status(200).json(doc)
  } catch (err: any) {
    if (err.code === 'P2025') return res.status(404).json({ error: '文档不存在' })
    console.error('Admin update knowledge doc error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// DELETE /api/admin/knowledge/:id — delete knowledge doc
router.delete('/knowledge/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await prisma.knowledgeDoc.delete({ where: { id: req.params.id } })
    return res.status(200).json({ success: true })
  } catch (err: any) {
    if (err.code === 'P2025') return res.status(404).json({ error: '文档不存在' })
    console.error('Admin delete knowledge doc error:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// ─── Live & Workshop Settings Persistence ─────────────────────
const liveSettingsFilePath = path.resolve(__dirname, '../../uploads/live_settings.json')

const defaultLiveSettings = {
  title: '',
  speaker: '',
  status: 'upcoming',
  startTime: '',
  joinUrl: '',
  description: '',
  liveImages: [],
  workshopTitle: '',
  workshopTime: '',
  workshopLocation: '',
  workshopDescription: '',
  workshopImages: [],
  heroVideoUrl: '',
  communityQrCode: '',
}




router.get('/live-settings', async (_req: AuthenticatedRequest, res: Response) => {
  try {
    if (fs.existsSync(liveSettingsFilePath)) {
      const data = fs.readFileSync(liveSettingsFilePath, 'utf-8')
      return res.status(200).json(JSON.parse(data))
    }
    return res.status(200).json(defaultLiveSettings)
  } catch (err) {
    return res.status(200).json(defaultLiveSettings)
  }
})

router.post('/live-settings', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const settings = req.body
    const dir = path.dirname(liveSettingsFilePath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    fs.writeFileSync(liveSettingsFilePath, JSON.stringify(settings, null, 2), 'utf-8')
    return res.status(200).json({ success: true, settings })
  } catch (err: any) {
    console.error('Save live settings error:', err)
    return res.status(500).json({ error: '保存设置失败' })
  }
})

export default router
