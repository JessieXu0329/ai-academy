import { Router, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import axios from 'axios'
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
const WECHAT_STATE_COOKIE = 'wechat_oauth_state'
const WECHAT_LOGIN_CODE_TYPE = 'wechat_oauth'
const WECHAT_LOGIN_CODE_TTL_MS = 5 * 60 * 1000
const WECHAT_PHONE_BINDING_PURPOSE = 'wechat_phone_binding'

interface WechatOAuthTokenResponse {
  access_token?: string
  expires_in?: number
  refresh_token?: string
  openid?: string
  scope?: string
  unionid?: string
  errcode?: number
  errmsg?: string
}

interface WechatUserInfoResponse {
  openid?: string
  nickname?: string
  headimgurl?: string
  unionid?: string
  errcode?: number
  errmsg?: string
}

function getWechatConfig() {
  const appId = process.env.WECHAT_OPEN_APP_ID?.trim()
  const appSecret = process.env.WECHAT_OPEN_APP_SECRET?.trim()
  const callbackUrl = process.env.WECHAT_OPEN_CALLBACK_URL?.trim()
  const publicUrl = process.env.APP_PUBLIC_URL?.trim()

  if (!appId || !appSecret || !callbackUrl || !publicUrl) {
    throw new Error('微信开放平台登录尚未配置')
  }

  const callback = new URL(callbackUrl)
  const frontend = new URL(publicUrl)
  if (!['http:', 'https:'].includes(callback.protocol) || !['http:', 'https:'].includes(frontend.protocol)) {
    throw new Error('微信登录回调地址配置无效')
  }

  return { appId, appSecret, callbackUrl: callback.toString(), publicUrl: frontend.toString() }
}

function readCookie(req: Request, name: string): string | undefined {
  const prefix = `${name}=`
  return (req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length)
}

function stateCookie(value: string, callbackUrl: string, maxAge: number): string {
  const secure = new URL(callbackUrl).protocol === 'https:' ? '; Secure' : ''
  return `${WECHAT_STATE_COOKIE}=${value}; Max-Age=${maxAge}; Path=/api/auth/wechat; HttpOnly; SameSite=Lax${secure}`
}

function valuesMatch(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer)
}

function wechatFrontendCallback(publicUrl: string, params: Record<string, string>): string {
  const target = new URL('/auth/wechat/callback', publicUrl)
  for (const [key, value] of Object.entries(params)) target.searchParams.set(key, value)
  return target.toString()
}

function escapeHtmlAttribute(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return entities[character]
  })
}

function sendWechatFrontendCallback(res: Response, target: string) {
  const scriptTarget = JSON.stringify(target).replace(/</g, '\\u003c')
  const attributeTarget = escapeHtmlAttribute(target)

  // The WeChat widget may open redirect_uri inside its iframe. Promote the
  // result to the top window before the one-time login code is consumed.
  return res
    .status(200)
    .type('html')
    .setHeader('Cache-Control', 'no-store')
    .setHeader('Referrer-Policy', 'no-referrer')
    .send(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="refresh" content="2;url=${attributeTarget}">
  <title>正在完成微信登录</title>
</head>
<body>
  <p>正在完成微信登录...</p>
  <script>
    (function () {
      var target = ${scriptTarget};
      try {
        if (window.top && window.top !== window) {
          window.top.location.replace(target);
          return;
        }
      } catch (_) {}
      window.location.replace(target);
    }());
  </script>
</body>
</html>`)
}

function hashWechatLoginCode(code: string): string {
  return crypto.createHash('sha256').update(code).digest('hex')
}

function hashSmsCode(phone: string, code: string): string {
  const pepper = process.env.SMS_CODE_PEPPER || JWT_SECRET
  return crypto.createHash('sha256').update(`${phone}:${code}:${pepper}`).digest('hex')
}

// ─── WeChat Open Platform Website Login ──────────────────────

// GET /api/auth/wechat/qr-config — provide public parameters for WeChat's embedded QR widget.
router.get('/wechat/qr-config', (_req: Request, res: Response) => {
  try {
    const config = getWechatConfig()
    const state = crypto.randomBytes(32).toString('base64url')
    res.setHeader('Set-Cookie', stateCookie(state, config.callbackUrl, 10 * 60))
    return res.status(200).json({
      appId: config.appId,
      scope: 'snsapi_login',
      redirectUri: config.callbackUrl,
      state,
    })
  } catch (error) {
    console.error('WeChat QR configuration failed:', error instanceof Error ? error.message : error)
    return res.status(503).json({ error: '微信登录暂不可用，请稍后再试' })
  }
})

// GET /api/auth/wechat/callback — exchange WeChat's code and issue a short-lived, one-time login code.
router.get('/wechat/callback', async (req: Request, res: Response) => {
  let config: ReturnType<typeof getWechatConfig>
  try {
    config = getWechatConfig()
  } catch (error) {
    console.error('WeChat login callback is not configured:', error instanceof Error ? error.message : error)
    return res.status(503).send('微信登录暂不可用')
  }

  const code = typeof req.query.code === 'string' ? req.query.code : ''
  const state = typeof req.query.state === 'string' ? req.query.state : ''
  const expectedState = readCookie(req, WECHAT_STATE_COOKIE) || ''
  res.setHeader('Set-Cookie', stateCookie('', config.callbackUrl, 0))

  if (!state || !expectedState || !valuesMatch(state, expectedState)) {
    return sendWechatFrontendCallback(
      res,
      wechatFrontendCallback(config.publicUrl, { error: 'invalid_state' }),
    )
  }
  if (!code) {
    return sendWechatFrontendCallback(
      res,
      wechatFrontendCallback(config.publicUrl, { error: 'authorization_denied' }),
    )
  }

  try {
    const tokenResponse = await axios.get<WechatOAuthTokenResponse>(
      'https://api.weixin.qq.com/sns/oauth2/access_token',
      {
        params: {
          appid: config.appId,
          secret: config.appSecret,
          code,
          grant_type: 'authorization_code',
        },
        timeout: 10_000,
      },
    )
    const token = tokenResponse.data
    if (!token.access_token || !token.openid) {
      throw new Error(`微信授权码交换失败${token.errcode ? ` (${token.errcode})` : ''}`)
    }

    const profileResponse = await axios.get<WechatUserInfoResponse>('https://api.weixin.qq.com/sns/userinfo', {
      params: { access_token: token.access_token, openid: token.openid, lang: 'zh_CN' },
      timeout: 10_000,
    })
    const profile = profileResponse.data
    if (!profile.openid || profile.errcode) {
      throw new Error(`微信用户信息获取失败${profile.errcode ? ` (${profile.errcode})` : ''}`)
    }

    const openId = profile.openid
    const unionId = profile.unionid || token.unionid || null
    const byOpenId = await prisma.user.findUnique({ where: { wechatOpenId: openId } })
    const byUnionId = unionId ? await prisma.user.findUnique({ where: { wechatUnionId: unionId } }) : null
    if (byOpenId && byUnionId && byOpenId.id !== byUnionId.id) {
      throw new Error('微信身份对应了多个本地账号，需要人工处理')
    }

    const existing = byOpenId || byUnionId
    const user = existing
      ? await prisma.user.update({
          where: { id: existing.id },
          data: {
            wechatOpenId: openId,
            wechatUnionId: unionId || existing.wechatUnionId,
            nickname: existing.nickname || profile.nickname || '微信用户',
            avatar: existing.avatar || profile.headimgurl || null,
          },
        })
      : await prisma.user.create({
          data: {
            wechatOpenId: openId,
            wechatUnionId: unionId,
            nickname: profile.nickname || '微信用户',
            avatar: profile.headimgurl || null,
            role: 'free',
          },
        })

    await prisma.verificationCode.updateMany({
      where: { target: user.id, type: WECHAT_LOGIN_CODE_TYPE, used: false },
      data: { used: true },
    })
    const loginCode = crypto.randomBytes(32).toString('base64url')
    await prisma.verificationCode.create({
      data: {
        target: user.id,
        code: hashWechatLoginCode(loginCode),
        type: WECHAT_LOGIN_CODE_TYPE,
        expiresAt: new Date(Date.now() + WECHAT_LOGIN_CODE_TTL_MS),
      },
    })

    return sendWechatFrontendCallback(
      res,
      wechatFrontendCallback(config.publicUrl, { code: loginCode }),
    )
  } catch (error) {
    console.error('WeChat login callback failed:', error instanceof Error ? error.message : error)
    return sendWechatFrontendCallback(
      res,
      wechatFrontendCallback(config.publicUrl, { error: 'wechat_api_error' }),
    )
  }
})

// POST /api/auth/wechat/exchange — consume the one-time code and return the existing JWT pair.
router.post('/wechat/exchange', async (req: Request, res: Response) => {
  const code = typeof req.body?.code === 'string' ? req.body.code : ''
  if (!/^[A-Za-z0-9_-]{40,100}$/.test(code)) {
    return res.status(400).json({ error: '微信登录凭证无效' })
  }

  const record = await prisma.verificationCode.findFirst({
    where: {
      code: hashWechatLoginCode(code),
      type: WECHAT_LOGIN_CODE_TYPE,
      used: false,
      expiresAt: { gt: new Date() },
    },
  })
  if (!record) {
    return res.status(400).json({ error: '微信登录凭证无效或已过期' })
  }

  const claimed = await prisma.verificationCode.updateMany({
    where: { id: record.id, used: false },
    data: { used: true },
  })
  if (claimed.count !== 1) {
    return res.status(400).json({ error: '微信登录凭证已使用' })
  }

  const user = await prisma.user.findUnique({ where: { id: record.target } })
  if (!user) {
    return res.status(400).json({ error: '微信登录用户不存在' })
  }

  if (!user.phone) {
    const bindingToken = jwt.sign(
      { userId: user.id, purpose: WECHAT_PHONE_BINDING_PURPOSE },
      JWT_SECRET,
      { expiresIn: '10m' },
    )
    return res.status(200).json({
      requiresPhoneBinding: true,
      bindingToken,
      user: { nickname: user.nickname, avatar: user.avatar },
    })
  }

  const isSubscribed = user.role === 'admin' || user.role === 'vip' || user.isSubscribed
  const tokens = await generateTokens(user.id, user.email || user.phone || user.id, isSubscribed, user.role)
  return res.status(200).json({
    message: '登录成功',
    ...tokens,
    user: {
      id: user.id,
      email: user.email,
      phone: user.phone,
      nickname: user.nickname,
      avatar: user.avatar,
      role: user.role,
      isSubscribed,
      subscriptionPlan: user.subscriptionPlan,
      subscriptionExpiresAt: user.subscriptionExpiresAt,
    },
  })
})

// POST /api/auth/wechat/bind-phone — require SMS ownership before completing first WeChat login.
router.post('/wechat/bind-phone', async (req: Request, res: Response) => {
  const bindingToken = typeof req.body?.bindingToken === 'string' ? req.body.bindingToken : ''
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : ''
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : ''

  if (!bindingToken || !/^1[3-9]\d{9}$/.test(phone) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: '请输入正确的手机号和验证码' })
  }

  let bindingUserId = ''
  try {
    const payload = jwt.verify(bindingToken, JWT_SECRET) as jwt.JwtPayload
    if (payload.purpose !== WECHAT_PHONE_BINDING_PURPOSE || typeof payload.userId !== 'string') {
      throw new Error('Invalid binding token')
    }
    bindingUserId = payload.userId
  } catch {
    return res.status(401).json({ error: '微信绑定已过期，请重新扫码' })
  }

  const verification = await prisma.verificationCode.findFirst({
    where: { target: phone, type: 'sms', used: false, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  })
  if (!verification || hashSmsCode(phone, code) !== verification.code) {
    return res.status(400).json({ error: '验证码错误或已过期' })
  }

  try {
    const user = await prisma.$transaction(async (tx) => {
      const claimed = await tx.verificationCode.updateMany({
        where: { id: verification.id, used: false },
        data: { used: true },
      })
      if (claimed.count !== 1) throw new Error('VERIFICATION_CODE_USED')

      const wechatUser = await tx.user.findUnique({ where: { id: bindingUserId } })
      if (!wechatUser?.wechatOpenId) throw new Error('WECHAT_USER_NOT_FOUND')

      if (wechatUser.phone) {
        if (wechatUser.phone !== phone) throw new Error('WECHAT_ALREADY_BOUND')
        return wechatUser
      }

      const phoneUser = await tx.user.findUnique({ where: { phone } })
      if (!phoneUser) {
        return tx.user.update({ where: { id: wechatUser.id }, data: { phone } })
      }
      if (phoneUser.id === wechatUser.id) return phoneUser
      if (phoneUser.wechatOpenId || phoneUser.wechatUnionId) {
        throw new Error('PHONE_ALREADY_BOUND')
      }

      // The provisional WeChat user has never received a JWT, so it cannot own business data.
      await tx.user.update({
        where: { id: wechatUser.id },
        data: { wechatOpenId: null, wechatUnionId: null },
      })
      const linkedUser = await tx.user.update({
        where: { id: phoneUser.id },
        data: {
          wechatOpenId: wechatUser.wechatOpenId,
          wechatUnionId: wechatUser.wechatUnionId,
          nickname: phoneUser.nickname || wechatUser.nickname,
          avatar: phoneUser.avatar || wechatUser.avatar,
        },
      })
      await tx.user.delete({ where: { id: wechatUser.id } })
      return linkedUser
    })

    const isSubscribed = user.role === 'admin' || user.role === 'vip' || user.isSubscribed
    const tokens = await generateTokens(user.id, user.email || user.phone || user.id, isSubscribed, user.role)
    return res.status(200).json({
      message: '手机号绑定成功',
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        nickname: user.nickname,
        avatar: user.avatar,
        role: user.role,
        isSubscribed,
        subscriptionPlan: user.subscriptionPlan,
        subscriptionExpiresAt: user.subscriptionExpiresAt,
      },
    })
  } catch (error) {
    const reason = error instanceof Error ? error.message : ''
    if (reason === 'PHONE_ALREADY_BOUND') {
      return res.status(409).json({ error: '该手机号已绑定其他微信账号' })
    }
    if (reason === 'WECHAT_ALREADY_BOUND') {
      return res.status(409).json({ error: '该微信已绑定其他手机号' })
    }
    if (reason === 'VERIFICATION_CODE_USED') {
      return res.status(400).json({ error: '验证码已使用，请重新获取' })
    }
    if (reason === 'WECHAT_USER_NOT_FOUND') {
      return res.status(400).json({ error: '微信登录状态无效，请重新扫码' })
    }
    console.error('WeChat phone binding failed:', error)
    return res.status(500).json({ error: '手机号绑定失败，请稍后重试' })
  }
})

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
