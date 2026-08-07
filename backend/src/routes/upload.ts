import { Router, Response, RequestHandler } from 'express'
import multer from 'multer'
import path from 'path'
import { requireAuth, requireAdmin } from '../middleware/auth'
import { AuthenticatedRequest } from '../types'
import { uploadFileToCos } from '../services/cos'

const router = Router()

// ─── Storage config ───────────────────────────────────────────
const storage = multer.memoryStorage()

// ─── Image upload (max 5MB) ─────────────────────────────────
const imageUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true)
    } else {
      cb(new Error('仅支持图片文件'))
    }
  },
}).single('image')

// ─── Video upload (max 200MB) ────────────────────────────────
const videoUpload = multer({
  storage,
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('video/')) {
      cb(null, true)
    } else {
      cb(new Error('仅支持视频文件'))
    }
  },
}).single('video')

// ─── Podcast audio upload (MP3 only, max 200MB) ─────────────
const audioUpload = multer({
  storage,
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const isMp3 = file.mimetype === 'audio/mpeg' || path.extname(file.originalname).toLowerCase() === '.mp3'
    if (isMp3) {
      cb(null, true)
    } else {
      cb(new Error('仅支持 MP3 音频文件'))
    }
  },
}).single('audio')

// ─── Multiple images upload (max 10MB per file, max 10 files) ─────────
const imagesUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true)
    } else {
      cb(new Error('仅支持图片文件'))
    }
  },
}).array('images', 10)

// ─── Shared handler ──────────────────────────────────────────
function handleUpload(uploadFn: RequestHandler) {
  return (req: AuthenticatedRequest, res: Response) => {
    uploadFn(req, res, async (err: any) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ error: '文件大小超出限制' })
        }
        return res.status(400).json({ error: err.message || '上传失败' })
      }
      const file = (req as any).file
      if (!file) {
        return res.status(400).json({ error: '未选择文件' })
      }
      try {
        const url = await uploadFileToCos(file.buffer, file.originalname, file.mimetype)
        return res.status(200).json({ url })
      } catch (uploadErr: any) {
        console.error('[COS Upload Error]', uploadErr)
        return res.status(500).json({ error: '上传至腾讯云对象存储失败' })
      }
    })
  }
}

function handleMultipleUpload(uploadFn: RequestHandler) {
  return (req: AuthenticatedRequest, res: Response) => {
    uploadFn(req, res, async (err: any) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ error: '单个图片大小超出限制' })
        }
        return res.status(400).json({ error: err.message || '上传失败' })
      }
      const files = (req as any).files as Express.Multer.File[]
      if (!files || files.length === 0) {
        return res.status(400).json({ error: '未选择图片文件' })
      }
      try {
        const uploadPromises = files.map((file) =>
          uploadFileToCos(file.buffer, file.originalname, file.mimetype)
        )
        const urls = await Promise.all(uploadPromises)
        return res.status(200).json({ urls })
      } catch (uploadErr: any) {
        console.error('[COS Multiple Upload Error]', uploadErr)
        return res.status(500).json({ error: '上传图片至腾讯云对象存储失败' })
      }
    })
  }
}

// ─── Routes ──────────────────────────────────────────────────
router.post('/image', requireAuth, requireAdmin, handleUpload(imageUpload))
router.post('/images', requireAuth, requireAdmin, handleMultipleUpload(imagesUpload))
router.post('/video', requireAuth, requireAdmin, handleUpload(videoUpload))
router.post('/audio', requireAuth, requireAdmin, handleUpload(audioUpload))
router.post('/avatar', requireAuth, handleUpload(imageUpload))

export default router
