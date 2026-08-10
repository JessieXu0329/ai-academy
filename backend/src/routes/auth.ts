import { Router, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import prisma from '../services/prisma'
import { requireAuth } from '../middleware/auth'
import { AuthenticatedRequest } from '../types'

import { sendSmsCode } from '../services/sms'

const router = Router()
const JWT_SECRET = process.env.JWT_SECRET || 'ai_academy_secret_token_12345!'
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'ai_academy_refresh_secret_12345!'
const SMS_CODE_EXPIRES_MINUTES = Number(process.env.TENCENT_SMS_CODE_EXPIRES_MINUTES || 2)
const SMS_SEND_INTERVAL_MS = 60 * 1000
const SMS_HOURLY_LIMIT = 10

function hashSmsCode(phone: string, code: string): string {
  const pepper = process.env.SMS_CODE_PEPPER || JWT_SECRET
  return crypto.createHash('sha256').update(`${phone}:${code}:${pepper}`).digest('hex')
}

// ─── Phone Login ───────────────────────────────────────────────

// POST /api/auth/phone/send-code — send SMS verification code
router.post('/phone/send-code', async (req: Request, res: Response) => {
  const { phone } = req.body
  if (!phone || !/^1[3-9]\d{9}$/.test(phone)) {
    return res.status(400).json({ error: '请输入正确的手机号' })
  }

  const recent = await prisma.verificationCode.findFirst({
    where: {
      target: phone,
      type: 'sms',
      createdAt: { gte: new Date(Date.now() - SMS_SEND_INTERVAL_MS) },
    },
    select: { id: true },
  })
  if (recent) {
    return res.status(429).json({ error: '验证码发送过于频繁，请稍后再试' })
  }

  const hourlyCount = await prisma.verificationCode.count({
    where: {
      target: phone,
      type: 'sms',
      createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
    },
  })
  if (hourlyCount >= SMS_HOURLY_LIMIT) {
    return res.status(429).json({ error: '验证码发送次数已达上限，请稍后再试' })
  }

  const code = String(crypto.randomInt(100000, 1000000))
  const expiresAt = new Date(Date.now() + SMS_CODE_EXPIRES_MINUTES * 60 * 1000)

  // Invalidate older codes so only the newest code can be used.
  await prisma.verificationCode.updateMany({
    where: { target: phone, type: 'sms', used: false },
    data: { used: true },
  })

  // Store code
  const verificationRecord = await prisma.verificationCode.create({
    data: { target: phone, code: hashSmsCode(phone, code), type: 'sms', expiresAt },
  })

  // Send via SMS service. Do not report success if Tencent rejects the request.
  const sent = await sendSmsCode(phone, code, SMS_CODE_EXPIRES_MINUTES)
  if (!sent) {
    await prisma.verificationCode.update({ where: { id: verificationRecord.id }, data: { used: true } })
    return res.status(502).json({ error: '短信发送失败，请稍后重试' })
  }

  return res.status(200).json({
    message: '验证码已发送',
  })
})

// POST /api/auth/phone/verify — verify SMS code and login/register
router.post('/phone/verify', async (req: Request, res: Response) => {
  const { phone, code } = req.body
  if (!phone || !code) {
    return res.status(400).json({ error: '手机号和验证码为必填项' })
  }

  // Verify code
  const record = await prisma.verificationCode.findFirst({
    where: { target: phone, type: 'sms', used: false, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  })

  if (!record || hashSmsCode(phone, code) !== record.code) {
    return res.status(400).json({ error: '验证码错误或已过期' })
  }

  await prisma.verificationCode.update({
    where: { id: record.id },
    data: { used: true },
  })

  // Find or create user
  let user = await prisma.user.findUnique({ where: { phone } })
  const isNew = !user
  if (!user) {
    user = await prisma.user.create({
      data: { phone, role: 'free' },
    })
  }

  const isSubscribedVal = user.role === 'admin' || user.role === 'vip' || user.isSubscribed
  const tokens = await generateTokens(user.id, user.email || user.phone || '', isSubscribedVal, user.role)
  return res.status(200).json({
    message: isNew ? '注册成功' : '登录成功',
    isNew,
    ...tokens,
    user: { id: user.id, phone: user.phone, email: user.email, isSubscribed: isSubscribedVal },
  })
})

// ─── Email Login ───────────────────────────────────────────────

// POST /api/auth/register — email + password registration
router.post('/register', async (req: Request, res: Response) => {
  const { email, password, nickname } = req.body

  if (!email || !password) {
    return res.status(400).json({ error: '邮箱和密码为必填项' })
  }
  if (password.length < 8) {
    return res.status(400).json({ error: '密码长度至少 8 位' })
  }

  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    return res.status(400).json({ error: '该邮箱已注册' })
  }

  const passwordHash = await bcrypt.hash(password, 10)
  const user = await prisma.user.create({
    data: { email, passwordHash, nickname: nickname || email.split('@')[0], role: 'free' },
  })

  const tokens = await generateTokens(user.id, user.email || '', false, user.role)
  return res.status(201).json({
    message: '注册成功',
    ...tokens,
    user: { id: user.id, email: user.email, nickname: user.nickname, isSubscribed: false },
  })
})

// POST /api/auth/login — email + password login
router.post('/login', async (req: Request, res: Response) => {
  const { email, password } = req.body

  if (!email || !password) {
    return res.status(400).json({ error: '邮箱和密码为必填项' })
  }

  const user = await prisma.user.findUnique({ where: { email } })
  if (!user || !user.passwordHash) {
    return res.status(400).json({ error: '邮箱或密码错误' })
  }

  const valid = await bcrypt.compare(password, user.passwordHash)
  if (!valid) {
    return res.status(400).json({ error: '邮箱或密码错误' })
  }

  const isSubscribedVal = user.role === 'admin' || user.role === 'vip' || user.isSubscribed
  const tokens = await generateTokens(user.id, user.email || '', isSubscribedVal, user.role)
  return res.status(200).json({
    message: '登录成功',
    ...tokens,
    user: { id: user.id, email: user.email, nickname: user.nickname, isSubscribed: isSubscribedVal },
  })
})

// ─── Admin Login ───────────────────────────────────────────────

// POST /api/auth/admin/login — admin login with username + password
router.post('/admin/login', async (req: Request, res: Response) => {
  const { username, password } = req.body

  if (!username || !password) {
    return res.status(400).json({ error: '用户名和密码为必填项' })
  }

  const user = await prisma.user.findUnique({ where: { username } })
  if (!user || !user.passwordHash || user.role !== 'admin') {
    return res.status(401).json({ error: '用户名或密码错误，或无管理员权限' })
  }

  const valid = await bcrypt.compare(password, user.passwordHash)
  if (!valid) {
    return res.status(401).json({ error: '用户名或密码错误' })
  }

  const tokens = await generateTokens(user.id, user.username || '', true, user.role)
  return res.status(200).json({
    message: '管理员登录成功',
    ...tokens,
    user: { id: user.id, username: user.username, nickname: user.nickname, role: user.role, isSubscribed: true },
  })
})

// ─── Current User ──────────────────────────────────────────────

// GET /api/auth/me — get current user from JWT
router.get('/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  let user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    select: { id: true, email: true, phone: true, nickname: true, avatar: true, role: true, isSubscribed: true, subscriptionPlan: true, subscriptionExpiresAt: true },
  })

  if (!user) {
    return res.status(404).json({ error: '用户不存在' })
  }

  if (user.isSubscribed && user.subscriptionExpiresAt && user.subscriptionExpiresAt <= new Date()) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: {
        role: user.role === 'vip' ? 'free' : user.role,
        isSubscribed: false,
        subscriptionPlan: null,
        subscriptionExpiresAt: null,
        subscribedAt: null,
      },
      select: { id: true, email: true, phone: true, nickname: true, avatar: true, role: true, isSubscribed: true, subscriptionPlan: true, subscriptionExpiresAt: true },
    })
  }

  if (user.role === 'admin' || (user.role === 'vip' && user.isSubscribed)) {
    (user as any).isSubscribed = true
  }

  return res.status(200).json(user)
})

// PUT /api/auth/profile — update current user's nickname and avatar
router.put('/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { nickname, avatar } = req.body
  const userId = req.user!.userId

  try {
    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        nickname: nickname !== undefined ? nickname : undefined,
        avatar: avatar !== undefined ? avatar : undefined,
      },
      select: { id: true, email: true, phone: true, nickname: true, avatar: true, role: true, isSubscribed: true, subscriptionPlan: true, subscriptionExpiresAt: true },
    })

    if (updated.role === 'admin' || updated.role === 'vip') {
      (updated as any).isSubscribed = true
    }

    return res.status(200).json(updated)
  } catch (err: any) {
    console.error('Update profile error:', err)
    return res.status(500).json({ error: '更新个人信息失败' })
  }
})

// ─── Questionnaire ─────────────────────────────────────────────

// POST /api/auth/questionnaire — save user questionnaire
router.post('/questionnaire', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { aiExperienceLevel, interests, dailyTime } = req.body
  const userId = req.user!.userId

  await prisma.userQuestionnaire.upsert({
    where: { userId },
    update: { aiExperienceLevel, interests, dailyTime },
    create: { userId, aiExperienceLevel, interests, dailyTime },
  })

  return res.status(200).json({ message: '问卷已保存' })
})

// ─── Token Refresh ─────────────────────────────────────────────

// POST /api/auth/refresh — refresh access token
router.post('/refresh', async (req: Request, res: Response) => {
  const { refreshToken } = req.body
  if (!refreshToken) {
    return res.status(400).json({ error: 'refreshToken 为必填项' })
  }

  const record = await prisma.refreshToken.findFirst({
    where: { token: refreshToken, revoked: false },
    include: { user: true },
  })

  if (!record || record.expiresAt < new Date()) {
    return res.status(401).json({ error: 'Refresh token 无效或已过期' })
  }

  // Revoke old token
  await prisma.refreshToken.update({ where: { id: record.id }, data: { revoked: true } })

  const tokens = await generateTokens(record.user.id, record.user.email || record.user.phone || '', record.user.isSubscribed, record.user.role)
  return res.status(200).json(tokens)
})

// ─── Helpers ───────────────────────────────────────────────────

async function generateTokens(userId: string, identifier: string, isSubscribed: boolean, role?: string) {
  const actualIsSubscribed = isSubscribed || role === 'admin' || role === 'vip'
  const accessToken = jwt.sign(
    { userId, email: identifier, isSubscribed: actualIsSubscribed, role: role || 'free' },
    JWT_SECRET,
    { expiresIn: '2h' },
  )

  const refreshToken = crypto.randomBytes(32).toString('hex')
  await prisma.refreshToken.create({
    data: {
      userId,
      token: refreshToken,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  })

  return { accessToken, refreshToken }
}

export default router
