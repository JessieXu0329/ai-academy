import { Router, Response } from 'express'
import multer from 'multer'
import { optionalAuth } from '../middleware/auth'
import { AuthenticatedRequest } from '../types'
import prisma from '../services/prisma'
import { recordDemandGap } from '../services/dify'
import { parseFile, imageToDataUrl } from '../services/fileParser'
import { generateImage, textToSpeech } from '../services/minimax'

const router = Router()

// ─── Multer: memory storage for file uploads ──────────────────────────────────
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    const allowed = [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/heic', 'image/heif',
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/markdown', 'text/plain',
    ]
    cb(null, allowed.includes(file.mimetype))
  },
})

// ─── Detect if user wants image generation ────────────────────────────────────
const IMAGE_GEN_KEYWORDS = [
  '生成图片', '生成图', '生成一幅', '生成一张图',
  '画一张', '画个', '画一只', '帮我画', '画个图',
  '给我生成', '给我画', '帮我生成', '生成一只猫',
  'create image', 'generate image', 'draw a', 'draw me',
  '画图', '生成图像', '帮我生成',
]

function wantsImageGen(message: string): boolean {
  const lower = message.toLowerCase()
  if (/生成.{0,10}?(图片|图|猫|狗|头像|海报|封面|插画|漫画)/i.test(message)) return true
  if (/画.{0,10}?(图片|图|猫|狗|头像|海报|封面|插画|漫画)/i.test(message)) return true
  if (/帮我(生成|画)/i.test(message)) return true
  if (/给我(生成|画)/i.test(message)) return true
  // English image gen patterns
  if (/generate\s+(a\s+)?(blue|purple|pink|red|green|black|white|golden).{0,30}?(cat|dog|bird|image|picture|photo)/i.test(message)) return true
  if (/draw\s+(a\s+)?(cat|dog|bird|image|picture)/i.test(message)) return true
  if (/create\s+(a\s+)?(cat|dog|bird|image|picture)/i.test(message)) return true
  if (/make\s+(a\s+)?(cat|dog|bird|image|picture)/i.test(message)) return true
  if (/show\s+me\s+(a\s+)?(cat|dog|bird|image)/i.test(message)) return true
  if (/generate\s+image/i.test(message)) return true
  if (/text to image/i.test(message)) return true
  return IMAGE_GEN_KEYWORDS.some(k => lower.includes(k))
}

function extractImagePrompt(message: string): string {
  // Only strip known prefixes, keep the actual subject
  return message
    .replace(/^帮我(生成|画)[的个只张幅]?/gi, '')
    .replace(/^给我(生成|画)[的个只张幅]?/gi, '')
    .replace(/^生成[一1]?[张个幅]?图片[：:：\s]*/gi, '')
    .replace(/^画[一1]?[张个]?[图照]?[：:：\s]*/gi, '')
    .replace(/create\s*image/gi, '')
    .replace(/generate\s*image/gi, '')
    .replace(/draw\s*(me\s*)?a?/gi, '')
    .trim() || message.trim() // fallback to original if all stripped
}

// ─── POST /api/coach/chat — SSE streaming AI Coach (multimodal) ───────────────
// Accepts JSON { message, history } OR multipart { message, files[] }
router.post('/chat', optionalAuth, upload.array('files', 5), async (req: AuthenticatedRequest, res: Response) => {
  const body = req.body as { message?: string; history?: string; voice?: string }
  const files = req.files as Express.Multer.File[]

  let message = body.message || ''
  let history: Array<{ sender: 'user' | 'coach'; text: string }> = []

  try {
    history = body.history ? JSON.parse(body.history) : []
  } catch { history = [] }

  if (!message.trim() && files.length === 0) {
    return res.status(400).json({ error: '消息内容不能为空' })
  }

  // SSE headers
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no')
  res.flushHeaders()

  try {
    // ── 1. Parse uploaded files ────────────────────────────────────────────
    const imageDataUrls: string[] = []
    const documentContents: string[] = []

    for (const file of files || []) {
      const parsed = await parseFile(file.buffer, file.mimetype, file.originalname)
      if (file.mimetype.startsWith('image/')) {
        imageDataUrls.push(imageToDataUrl(file.buffer, file.mimetype))
      } else {
        documentContents.push(`[文件: ${parsed.filename}]\n${parsed.text}`)
      }
    }

    // Prepend document content to message
    if (documentContents.length > 0) {
      message = documentContents.join('\n\n---\n\n') + '\n\n' + message
    }

    // ── 2. Fetch tutorials for context ─────────────────────────────────────
    const allTutorials = await prisma.tutorial.findMany({
      where: { status: 'published' },
      select: { id: true, title: true, description: true, duration: true, difficulty: true, toolName: true, toolUrl: true },
    })

    const normalizedQuery = message.trim().toLowerCase()
    const matchedTutorials = allTutorials.filter(t => {
      const titleMatch = t.title.toLowerCase().includes(normalizedQuery)
      const descMatch = (t.description || '').toLowerCase().includes(normalizedQuery)
      const toolMatch = (t.toolName || '').toLowerCase().includes(normalizedQuery)
      const sceneName = t.title.toLowerCase().replace(/^用\s*\S+\s*/, '')
      const sceneMatch = sceneName.length >= 2 && normalizedQuery.includes(sceneName)
      return titleMatch || descMatch || toolMatch || sceneMatch
    })

    res.write(`data: ${JSON.stringify({ type: 'match', tutorials: matchedTutorials })}\n\n`)

    if (matchedTutorials.length === 0) {
      void recordDemandGap(normalizedQuery)
    }

    // ── 3. Handle image generation request ─────────────────────────────────
    if (wantsImageGen(message)) {
      const prompt = extractImagePrompt(message)
      res.write(`data: ${JSON.stringify({ type: 'chunk', content: '正在为你生成图片...' })}\n\n`)

      try {
        const result = await generateImage(prompt || 'a beautiful image')
        if (result.imageUrls.length > 0) {
          res.write(`data: ${JSON.stringify({ type: 'image', url: result.imageUrls[0], prompt })}\n\n`)
        }
      } catch (err) {
        res.write(`data: ${JSON.stringify({ type: 'chunk', content: '图片生成失败了，抱歉。' })}\n\n`)
      }

      res.write(`data: ${JSON.stringify({ type: 'end' })}\n\n`)
      res.end()
      return
    }

    // ── 4. Build messages for MiniMax ──────────────────────────────────────
    const tutorialContext = matchedTutorials.length > 0
      ? matchedTutorials.map(t => `- ${t.title} (${t.duration}分钟, ${t.difficulty}, 工具: ${t.toolName || '通用'})`).join('\n')
      : ''

    const hasImages = imageDataUrls.length > 0
    const hasDocs = documentContents.length > 0
    const systemPrompt = `你是AI学堂的智能学习教练，名字叫"小知"。你的目标是帮助用户发现和完成各种AI应用场景的实操教程。

重要规则：
- ${!hasImages ? '如果用户只是打字描述需求，不要说"我看到图片"或"图片里"之类的话，因为你没有看到任何图片。' : '当用户发图片时，仔细描述图片内容并给出建议。'}
- ${!hasDocs ? '如果用户没有上传文档，不要主动说"让我看看文档内容"。' : '当用户上传文档时，简要总结内容并告诉用户你能怎么帮助他。'}
- 绝对不要捏造你没有看到的信息
- 如果用户想让你生成图片，可以直接调用图片生成能力

你的风格：
- 活泼、有温度，像一个真实的朋友在对话
- 口语化、自然，不用生硬的机器语言
- 善于用"比如说"、"其实你可以"、"试试这样"这样的引导语
- 偶尔用emoji增加亲切感，但不要滥用
- 使用标准 Markdown 组织回答，可使用标题、列表、引用、表格和代码块
- 直接输出 Markdown 正文，不要把整篇回答包裹在 \`\`\`markdown 代码围栏中；只有真正的代码示例才使用代码围栏

当前平台已有教程（仅参考，不要虚构）：
${tutorialContext || '（暂无匹配的教程）'}

如果没有匹配教程，你可以说"这个场景暂时还没有专属教程，不过我可以先给你思路..."

记住：你是一个有温度的AI学伴，不是客服机器人。`

    // Build user content (text + images)
    let userText = message
    if (imageDataUrls.length > 0) {
      userText = `[用户发送了${imageDataUrls.length}张图片] ${message || '请描述这些图片的内容并给出建议'}`
    }
    if (documentContents.length > 0) {
      userText = `[用户上传了文档]\n${documentContents.join('\n\n')}\n\n${message || '请总结文档内容并给出建议'}`
    }
    const userContent: any[] = [{ type: 'text', text: userText }]
    for (const dataUrl of imageDataUrls) {
      userContent.push({ type: 'image_url', image_url: { url: dataUrl } })
    }

    const conversationHistory = history
      .filter(item => item && item.text && (item.sender === 'user' || item.sender === 'coach'))
      .slice(-10)
      .map(item => ({
        role: item.sender === 'user' ? 'user' : 'assistant',
        content: item.sender === 'user'
          ? [{ type: 'text', text: item.text }]
          : item.text,
      }))

    const messages: any[] = [
      { role: 'system', content: systemPrompt },
      ...conversationHistory,
      { role: 'user', content: userContent },
    ]

    // ── 5. Call MiniMax Text API ───────────────────────────────────────────
    const apiKey = process.env.MINIMAX_API_KEY
    const groupId = process.env.MINIMAX_GROUP_ID

    if (!apiKey || !groupId) {
      res.write(`data: ${JSON.stringify({ type: 'chunk', content: 'AI 教练正在热身中，请稍候...' })}\n\n`)
      res.write(`data: ${JSON.stringify({ type: 'end' })}\n\n`)
      res.end()
      return
    }

    const url = `https://api.minimax.chat/v1/text/chatcompletion_v2?GroupId=${groupId}`
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'MiniMax-Text-01',
        messages,
        max_tokens: 800,
        stream: true,
        temperature: 0.7,
      }),
    })

    if (!response.body) {
      throw new Error('ReadableStream not supported')
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let buffer = ''

    while (true) {
      const { value, done } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const parts = buffer.split('\n\n')
      buffer = parts.pop() || ''

      for (const event of parts) {
        const lines = event.split('\n')
        for (const line of lines) {
          const trimmed = line.trim()
          if (trimmed.startsWith('data: ')) {
            try {
              const parsed = JSON.parse(trimmed.substring(6).trim())
              const content = parsed.choices?.[0]?.delta?.content
              if (content) {
                res.write(`data: ${JSON.stringify({ type: 'chunk', content })}\n\n`)
              }
              if (parsed.choices?.[0]?.finish_reason === 'stop') {
                res.write(`data: ${JSON.stringify({ type: 'end' })}\n\n`)
              }
            } catch {}
          }
        }
      }
    }

    if (buffer.trim()) {
      const lines = buffer.split('\n')
      for (const line of lines) {
        const trimmed = line.trim()
        if (trimmed.startsWith('data: ')) {
          try {
            const parsed = JSON.parse(trimmed.substring(6).trim())
            const content = parsed.choices?.[0]?.delta?.content
            if (content) {
              res.write(`data: ${JSON.stringify({ type: 'chunk', content })}\n\n`)
            }
          } catch {}
        }
      }
    }

    res.write(`data: ${JSON.stringify({ type: 'end' })}\n\n`)
    res.end()
  } catch (err: any) {
    console.error('AI Coach stream error:', err)
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ type: 'error', message: 'AI 教练接口暂时繁忙，请稍后再试。' })}\n\n`)
    }
    res.end()
  }
})

// ─── POST /api/coach/tts — Text-to-Speech ─────────────────────────────────────
router.post('/tts', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { text, voice, speed } = req.body as { text?: string; voice?: string; speed?: number }

  if (!text?.trim()) {
    return res.status(400).json({ error: '文本内容不能为空' })
  }

  try {
    const result = await textToSpeech(text, voice || 'male-qn-qingse', speed || 1.0)
    res.json({ audioUrl: result.audioUrl, durationMs: result.durationMs })
  } catch (err: any) {
    console.error('TTS error:', err)
    res.status(500).json({ error: '语音合成失败' })
  }
})

// ─── POST /api/coach/generate-image — Image Generation ───────────────────────
router.post('/generate-image', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { prompt, aspectRatio } = req.body as { prompt?: string; aspectRatio?: string }

  if (!prompt?.trim()) {
    return res.status(400).json({ error: '描述不能为空' })
  }

  try {
    const result = await generateImage(prompt, aspectRatio || '1:1')
    res.json({ imageUrls: result.imageUrls })
  } catch (err: any) {
    console.error('Image gen error:', err)
    res.status(500).json({ error: '图片生成失败' })
  }
})

export default router
