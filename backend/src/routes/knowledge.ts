import { Router, Request, Response } from 'express'
import prisma from '../services/prisma'

const router = Router()

// GET /api/knowledge — list published knowledge docs
router.get('/', async (req: Request, res: Response) => {
  const { category, q } = req.query

  const where: any = {
    status: 'published',
  }

  if (category && typeof category === 'string' && category !== '全部') {
    where.category = category
  }

  if (q && typeof q === 'string') {
    const search = q.trim()
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
      { content: { contains: search, mode: 'insensitive' } },
    ]
  }

  try {
    const docs = await prisma.knowledgeDoc.findMany({
      where,
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'desc' }
      ],
    })
    return res.status(200).json(docs)
  } catch (err: any) {
    console.error('Failed to list knowledge docs:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

// GET /api/knowledge/:id — get a single knowledge doc and increment view count
router.get('/:id', async (req: Request, res: Response) => {
  const { id } = req.params

  try {
    const doc = await prisma.knowledgeDoc.findUnique({
      where: { id },
    })

    if (!doc) {
      return res.status(404).json({ error: '未找到该知识笔记' })
    }

    // Increment view count
    await prisma.knowledgeDoc.update({
      where: { id },
      data: { viewCount: { increment: 1 } },
    })

    return res.status(200).json(doc)
  } catch (err: any) {
    console.error('Failed to get knowledge doc detail:', err)
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

export default router
