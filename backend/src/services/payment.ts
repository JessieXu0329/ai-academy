import axios, { AxiosRequestConfig } from 'axios'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { Prisma } from '@prisma/client'
import prisma from './prisma'

const API_BASE = 'https://api.mch.weixin.qq.com'
export const VIP_PRICE_FEN = 4900
export const ORDER_TTL_MINUTES = 30
const ORDER_CHECK_INTERVAL_MS = 8_000

type WechatHeaders = Record<string, string | string[] | undefined>

interface PaymentConfig {
  mchId: string
  appId: string
  apiV3Key: string
  publicKeyId: string
  publicKey: crypto.KeyObject
  privateKey: crypto.KeyObject
  merchantSerial: string
  notifyUrl: string
  refundNotifyUrl: string
  miniAppSecret: string
}

interface WechatTransaction {
  appid: string
  mchid: string
  out_trade_no: string
  transaction_id?: string
  trade_state: string
  success_time?: string
  amount: { total: number; currency?: string }
}

let cachedConfig: PaymentConfig | null = null

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`缺少微信支付环境变量：${name}`)
  return value
}

function resolveSecretPath(value: string): string {
  return path.isAbsolute(value) ? value : path.resolve(process.cwd(), value)
}

function getConfig(): PaymentConfig {
  if (cachedConfig) return cachedConfig

  const privateKeyPath = resolveSecretPath(requiredEnv('WECHAT_PAY_PRIVATE_KEY_PATH'))
  const merchantCertPath = resolveSecretPath(requiredEnv('WECHAT_PAY_MERCHANT_CERT_PATH'))
  const publicKeyPath = resolveSecretPath(requiredEnv('WECHAT_PAY_PUBLIC_KEY_PATH'))
  const merchantCertificate = new crypto.X509Certificate(fs.readFileSync(merchantCertPath))

  cachedConfig = {
    mchId: requiredEnv('WECHAT_PAY_MCH_ID'),
    appId: requiredEnv('WECHAT_PAY_APP_ID'),
    apiV3Key: requiredEnv('WECHAT_PAY_API_V3_KEY'),
    publicKeyId: requiredEnv('WECHAT_PAY_PUBLIC_KEY_ID'),
    privateKey: crypto.createPrivateKey(fs.readFileSync(privateKeyPath)),
    publicKey: crypto.createPublicKey(fs.readFileSync(publicKeyPath)),
    merchantSerial: merchantCertificate.serialNumber,
    notifyUrl: requiredEnv('WECHAT_PAY_NOTIFY_URL'),
    refundNotifyUrl: requiredEnv('WECHAT_PAY_REFUND_NOTIFY_URL'),
    miniAppSecret: process.env.WECHAT_MINI_APP_SECRET?.trim() || '',
  }

  if (Buffer.byteLength(cachedConfig.apiV3Key) !== 32) {
    throw new Error('WECHAT_PAY_API_V3_KEY 必须是 32 字节')
  }

  return cachedConfig
}

function signMessage(message: string): string {
  return crypto.sign('RSA-SHA256', Buffer.from(message), getConfig().privateKey).toString('base64')
}

function authorization(method: string, requestPath: string, body: string): string {
  const config = getConfig()
  const timestamp = Math.floor(Date.now() / 1000).toString()
  const nonce = crypto.randomBytes(16).toString('hex')
  const signature = signMessage(`${method}\n${requestPath}\n${timestamp}\n${nonce}\n${body}\n`)
  return `WECHATPAY2-SHA256-RSA2048 mchid="${config.mchId}",nonce_str="${nonce}",timestamp="${timestamp}",serial_no="${config.merchantSerial}",signature="${signature}"`
}

function headerValue(headers: WechatHeaders, name: string): string {
  const value = headers[name.toLowerCase()] ?? headers[name]
  return Array.isArray(value) ? value[0] || '' : value || ''
}

function verifyWechatSignature(headers: WechatHeaders, rawBody: string, checkTimestamp = true): boolean {
  const config = getConfig()
  const serial = headerValue(headers, 'wechatpay-serial')
  const timestamp = headerValue(headers, 'wechatpay-timestamp')
  const nonce = headerValue(headers, 'wechatpay-nonce')
  const signature = headerValue(headers, 'wechatpay-signature')

  if (!timestamp || !nonce || !signature || serial !== config.publicKeyId) return false
  if (signature.startsWith('WECHATPAY/SIGNTEST/')) return false
  if (checkTimestamp && Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false

  return crypto.verify(
    'RSA-SHA256',
    Buffer.from(`${timestamp}\n${nonce}\n${rawBody}\n`),
    config.publicKey,
    Buffer.from(signature, 'base64'),
  )
}

async function requestWechat<T>(method: 'GET' | 'POST', requestPath: string, body?: unknown): Promise<T> {
  const rawRequestBody = body === undefined ? '' : JSON.stringify(body)
  const options: AxiosRequestConfig = {
    method,
    url: `${API_BASE}${requestPath}`,
    // Send the exact bytes that were signed; do not let Axios serialize the object again.
    data: rawRequestBody || undefined,
    headers: {
      Authorization: authorization(method, requestPath, rawRequestBody),
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'User-Agent': 'ai-academy-wechatpay/1.0',
    },
    timeout: 15_000,
    transformResponse: [(value) => value],
    validateStatus: () => true,
  }

  const response = await axios.request<string>(options)
  const rawResponseBody = response.data || ''
  if (!verifyWechatSignature(response.headers as WechatHeaders, rawResponseBody, false)) {
    throw new Error('微信支付响应验签失败')
  }

  const parsed = rawResponseBody ? JSON.parse(rawResponseBody) : {}
  if (response.status < 200 || response.status >= 300) {
    const error = new Error(parsed.message || `微信支付接口返回 HTTP ${response.status}`) as Error & { code?: string }
    error.code = parsed.code
    throw error
  }
  return parsed as T
}

function formatRfc3339(date: Date): string {
  const chinaTime = new Date(date.getTime() + 8 * 60 * 60 * 1000)
  return chinaTime.toISOString().replace('Z', '+08:00')
}

function addOneYear(date: Date): Date {
  const next = new Date(date)
  next.setUTCFullYear(next.getUTCFullYear() + 1)
  return next
}

function makeOutTradeNo(): string {
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14)
  return `VIP${stamp}${crypto.randomBytes(5).toString('hex').toUpperCase()}`
}

export function decryptNotificationResource(resource: any): any {
  if (resource?.algorithm !== 'AEAD_AES_256_GCM') throw new Error('不支持的微信支付回调加密算法')
  const encrypted = Buffer.from(resource.ciphertext, 'base64')
  const authTag = encrypted.subarray(encrypted.length - 16)
  const ciphertext = encrypted.subarray(0, encrypted.length - 16)
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    Buffer.from(getConfig().apiV3Key),
    Buffer.from(resource.nonce),
  )
  decipher.setAuthTag(authTag)
  decipher.setAAD(Buffer.from(resource.associated_data || ''))
  return JSON.parse(Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8'))
}

export function verifyPaymentNotification(headers: WechatHeaders, rawBody: string): boolean {
  return verifyWechatSignature(headers, rawBody)
}

export async function createNativeOrder(userId: string, clientIp?: string) {
  const now = new Date()
  const reusable = await prisma.paymentOrder.findFirst({
    where: {
      userId,
      amount: VIP_PRICE_FEN,
      status: 'NOTPAY',
      expiresAt: { gt: now },
      codeUrl: { not: null },
    },
    orderBy: { createdAt: 'desc' },
  })
  if (reusable?.codeUrl) return serializeOrder(reusable)

  const outTradeNo = makeOutTradeNo()
  const expiresAt = new Date(now.getTime() + ORDER_TTL_MINUTES * 60_000)
  const order = await prisma.paymentOrder.create({
    data: { outTradeNo, userId, amount: VIP_PRICE_FEN, status: 'CREATING', expiresAt },
  })

  try {
    const config = getConfig()
    const requestBody: Record<string, unknown> = {
      appid: config.appId,
      mchid: config.mchId,
      description: 'AI应用学堂年度VIP会员',
      out_trade_no: outTradeNo,
      time_expire: formatRfc3339(expiresAt),
      attach: userId,
      notify_url: config.notifyUrl,
      amount: { total: VIP_PRICE_FEN, currency: 'CNY' },
    }
    if (clientIp) requestBody.scene_info = { payer_client_ip: clientIp }

    const result = await requestWechat<{ code_url: string }>('POST', '/v3/pay/transactions/native', requestBody)
    const updated = await prisma.paymentOrder.update({
      where: { id: order.id },
      data: { status: 'NOTPAY', codeUrl: result.code_url },
    })
    return serializeOrder(updated)
  } catch (error) {
    await prisma.paymentOrder.update({ where: { id: order.id }, data: { status: 'FAILED' } }).catch(() => {})
    throw error
  }
}

type MiniSessionResponse = { openid?: string; session_key?: string; errcode?: number; errmsg?: string }

async function resolveMiniProgramOpenId(code: string): Promise<string> {
  const miniAppSecret = getConfig().miniAppSecret
  if (!miniAppSecret) throw new Error('小程序支付未配置（缺少 WECHAT_MINI_APP_SECRET）')
  const result = await axios.get<MiniSessionResponse>('https://api.weixin.qq.com/sns/jscode2session', {
    params: { appid: getConfig().appId, secret: miniAppSecret, js_code: code, grant_type: 'authorization_code' },
    timeout: 10_000,
  })
  if (result.data?.openid) return result.data.openid
  throw new Error(`微信登录凭证无效${result.data?.errmsg ? `：${result.data.errmsg}` : ''}`)
}

function createMiniPaySignature(prepayId: string) {
  const config = getConfig()
  const timeStamp = Math.floor(Date.now() / 1000).toString()
  const nonceStr = crypto.randomBytes(16).toString('hex')
  const packageValue = `prepay_id=${prepayId}`
  const paySign = signMessage(`${config.appId}\n${timeStamp}\n${nonceStr}\n${packageValue}\n`)
  return { timeStamp, nonceStr, package: packageValue, signType: 'RSA', paySign }
}

export async function createMiniOrder(userId: string, code: string, clientIp?: string) {
  if (!code || code.length > 512) throw new Error('缺少微信登录凭证')
  const openid = await resolveMiniProgramOpenId(code)
  const now = new Date()
  const expiresAt = new Date(now.getTime() + ORDER_TTL_MINUTES * 60_000)
  const order = await prisma.paymentOrder.create({
    data: { outTradeNo: makeOutTradeNo(), userId, amount: VIP_PRICE_FEN, status: 'CREATING', expiresAt },
  })
  try {
    const config = getConfig()
    const requestBody: Record<string, unknown> = {
      appid: config.appId,
      mchid: config.mchId,
      description: 'AI应用学堂年度VIP会员',
      out_trade_no: order.outTradeNo,
      time_expire: formatRfc3339(expiresAt),
      attach: userId,
      notify_url: config.notifyUrl,
      amount: { total: VIP_PRICE_FEN, currency: 'CNY' },
      payer: { openid },
    }
    if (clientIp) requestBody.scene_info = { payer_client_ip: clientIp }
    const result = await requestWechat<{ prepay_id: string }>('POST', '/v3/pay/transactions/jsapi', requestBody)
    await prisma.paymentOrder.update({ where: { id: order.id }, data: { status: 'NOTPAY' } })
    return { orderId: order.outTradeNo, amount: VIP_PRICE_FEN / 100, amountFen: VIP_PRICE_FEN, status: 'NOTPAY', expiresAt: expiresAt.toISOString(), ...createMiniPaySignature(result.prepay_id) }
  } catch (error) {
    await prisma.paymentOrder.update({ where: { id: order.id }, data: { status: 'FAILED' } }).catch(() => {})
    throw error
  }
}

function serializeOrder(order: { outTradeNo: string; codeUrl: string | null; amount: number; status: string; expiresAt: Date }) {
  return {
    orderId: order.outTradeNo,
    codeUrl: order.codeUrl,
    amount: order.amount / 100,
    amountFen: order.amount,
    status: order.status,
    expiresAt: order.expiresAt.toISOString(),
  }
}

async function activateVip(transaction: WechatTransaction, notificationId?: string) {
  const config = getConfig()
  if (transaction.appid !== config.appId || transaction.mchid !== config.mchId) throw new Error('支付回调商户信息不匹配')
  if (transaction.trade_state !== 'SUCCESS') return

  await prisma.$transaction(async (tx) => {
    const order = await tx.paymentOrder.findUnique({ where: { outTradeNo: transaction.out_trade_no } })
    if (!order) throw new Error('支付订单不存在')
    if (order.amount !== transaction.amount.total || transaction.amount.currency && transaction.amount.currency !== 'CNY') {
      throw new Error('支付金额或币种不匹配')
    }
    if (order.status === 'SUCCESS' || order.status === 'REFUNDED') return

    const claimed = await tx.paymentOrder.updateMany({
      where: { id: order.id, status: { notIn: ['SUCCESS', 'REFUNDED', 'PROCESSING_PAYMENT'] } },
      data: { status: 'PROCESSING_PAYMENT' },
    })
    if (claimed.count !== 1) return

    const user = await tx.user.findUniqueOrThrow({ where: { id: order.userId } })
    const paidAt = transaction.success_time ? new Date(transaction.success_time) : new Date()
    const currentExpiry = user.subscriptionExpiresAt
    const vipStartAt = currentExpiry && currentExpiry > paidAt ? currentExpiry : paidAt
    const vipEndAt = addOneYear(vipStartAt)

    await tx.user.update({
      where: { id: order.userId },
      data: {
        role: user.role === 'admin' ? 'admin' : 'vip',
        isSubscribed: true,
        subscriptionPlan: 'yearly',
        subscribedAt: user.subscribedAt || paidAt,
        subscriptionExpiresAt: vipEndAt,
      },
    })
    await tx.paymentOrder.update({
      where: { id: order.id },
      data: {
        status: 'SUCCESS',
        transactionId: transaction.transaction_id,
        notificationId: notificationId || order.notificationId,
        paidAt,
        vipStartAt,
        vipEndAt,
      },
    })
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
}

export async function handlePaymentSuccess(transaction: WechatTransaction, notificationId?: string) {
  await activateVip(transaction, notificationId)
}

async function claimOrderCheck(orderId: string): Promise<boolean> {
  const cutoff = new Date(Date.now() - ORDER_CHECK_INTERVAL_MS)
  const claimed = await prisma.paymentOrder.updateMany({
    where: {
      id: orderId,
      status: 'NOTPAY',
      OR: [
        { lastCheckedAt: null },
        { lastCheckedAt: { lte: cutoff } },
      ],
    },
    data: { lastCheckedAt: new Date() },
  })
  return claimed.count === 1
}

async function queryAndSyncOrder(order: { id: string; outTradeNo: string }): Promise<string> {
  const requestPath = `/v3/pay/transactions/out-trade-no/${encodeURIComponent(order.outTradeNo)}?mchid=${getConfig().mchId}`
  const result = await requestWechat<WechatTransaction>('GET', requestPath)
  if (result.trade_state === 'SUCCESS') {
    await activateVip(result)
  } else if (result.trade_state === 'CLOSED') {
    await prisma.paymentOrder.updateMany({
      where: { id: order.id, status: 'NOTPAY' },
      data: { status: 'CLOSED' },
    })
  }
  return result.trade_state
}

export async function getOrderStatus(userId: string, outTradeNo: string) {
  let order = await prisma.paymentOrder.findFirst({ where: { userId, outTradeNo } })
  if (!order) return null

  if (order.status === 'NOTPAY' && await claimOrderCheck(order.id)) {
    await queryAndSyncOrder(order)
  }

  order = await prisma.paymentOrder.findUniqueOrThrow({ where: { id: order.id } })
  if (order.status === 'NOTPAY' && order.expiresAt <= new Date()) {
    const requestPath = `/v3/pay/transactions/out-trade-no/${encodeURIComponent(outTradeNo)}/close`
    try {
      await requestWechat('POST', requestPath, { mchid: getConfig().mchId })
      order = await prisma.paymentOrder.update({ where: { id: order.id }, data: { status: 'CLOSED' } })
    } catch (error: any) {
      if (error.code !== 'ORDERPAID') throw error
    }
  }

  return {
    orderId: order.outTradeNo,
    status: order.status,
    paidAt: order.paidAt?.toISOString() || null,
    expiresAt: order.expiresAt.toISOString(),
  }
}

export async function closeNativeOrder(outTradeNo: string) {
  const order = await prisma.paymentOrder.findUnique({ where: { outTradeNo } })
  if (!order || order.status !== 'NOTPAY') return order?.status || null

  const queryPath = `/v3/pay/transactions/out-trade-no/${encodeURIComponent(outTradeNo)}?mchid=${getConfig().mchId}`
  const transaction = await requestWechat<WechatTransaction>('GET', queryPath)
  if (transaction.trade_state === 'SUCCESS') {
    await activateVip(transaction)
    return 'SUCCESS'
  }
  if (transaction.trade_state === 'CLOSED') {
    await prisma.paymentOrder.update({ where: { id: order.id }, data: { status: 'CLOSED' } })
    return 'CLOSED'
  }
  if (transaction.trade_state !== 'NOTPAY') return transaction.trade_state

  const closePath = `/v3/pay/transactions/out-trade-no/${encodeURIComponent(outTradeNo)}/close`
  await requestWechat('POST', closePath, { mchid: getConfig().mchId })
  await prisma.paymentOrder.update({ where: { id: order.id }, data: { status: 'CLOSED' } })
  return 'CLOSED'
}

// 回调缺失或用户关闭支付弹窗时，持续主动查单并执行同一套 VIP 入账逻辑。
export async function reconcilePendingOrders() {
  const cutoff = new Date(Date.now() - ORDER_CHECK_INTERVAL_MS)
  const pending = await prisma.paymentOrder.findMany({
    where: {
      status: 'NOTPAY',
      expiresAt: { gt: new Date() },
      OR: [
        { lastCheckedAt: null },
        { lastCheckedAt: { lte: cutoff } },
      ],
    },
    orderBy: { createdAt: 'asc' },
    take: 20,
    select: { id: true, outTradeNo: true },
  })

  for (const order of pending) {
    if (!await claimOrderCheck(order.id)) continue
    try {
      await queryAndSyncOrder(order)
    } catch (error) {
      console.error(`Reconcile WeChat order failed: ${order.outTradeNo}`, error)
    }
  }
  return pending.length
}

// 兼容旧版本：历史支付可能已写入会员权益，但 role 仍停留在 free。
export async function repairActiveVipRoles() {
  const now = new Date()
  const repaired = await prisma.user.updateMany({
    where: {
      role: 'free',
      isSubscribed: true,
      OR: [
        { subscriptionExpiresAt: null },
        { subscriptionExpiresAt: { gt: now } },
      ],
    },
    data: { role: 'vip' },
  })
  return repaired.count
}

export async function closeExpiredOrders() {
  const expired = await prisma.paymentOrder.findMany({
    where: { status: 'NOTPAY', expiresAt: { lte: new Date() } },
    orderBy: { expiresAt: 'asc' },
    take: 20,
  })
  for (const order of expired) {
    try {
      await closeNativeOrder(order.outTradeNo)
    } catch (error) {
      console.error(`Close expired WeChat order failed: ${order.outTradeNo}`, error)
    }
  }
  return expired.length
}

export async function requestRefund(outTradeNo: string, reason = '用户申请退款') {
  const order = await prisma.paymentOrder.findUnique({ where: { outTradeNo } })
  if (!order || order.status !== 'SUCCESS') throw new Error('订单不存在或当前状态不可退款')

  const refundNo = order.refundNo || `R${order.outTradeNo}`
  const result = await requestWechat<any>('POST', '/v3/refund/domestic/refunds', {
    out_trade_no: order.outTradeNo,
    out_refund_no: refundNo,
    reason,
    notify_url: getConfig().refundNotifyUrl,
    amount: { refund: order.amount, total: order.amount, currency: 'CNY' },
  })

  await prisma.paymentOrder.update({
    where: { id: order.id },
    data: { refundNo, refundId: result.refund_id, refundStatus: result.status },
  })
  if (result.status === 'SUCCESS') await applyRefundSuccess(order.outTradeNo, refundNo, result.refund_id)
  return { orderId: order.outTradeNo, refundNo, status: result.status }
}

export async function applyRefundSuccess(outTradeNo: string, refundNo?: string, refundId?: string) {
  await prisma.$transaction(async (tx) => {
    const order = await tx.paymentOrder.findUnique({ where: { outTradeNo } })
    if (!order) throw new Error('退款对应的支付订单不存在')
    if (order.status === 'REFUNDED') return

    const claimed = await tx.paymentOrder.updateMany({
      where: { id: order.id, status: { not: 'REFUNDED' } },
      data: { status: 'PROCESSING_REFUND' },
    })
    if (claimed.count !== 1) return

    const user = await tx.user.findUniqueOrThrow({ where: { id: order.userId } })
    const duration = order.vipStartAt && order.vipEndAt
      ? order.vipEndAt.getTime() - order.vipStartAt.getTime()
      : 365 * 24 * 60 * 60 * 1000
    const currentExpiry = user.subscriptionExpiresAt || new Date()
    const reducedExpiry = new Date(currentExpiry.getTime() - duration)
    const active = reducedExpiry > new Date()

    await tx.user.update({
      where: { id: order.userId },
      data: {
        role: user.role === 'admin' ? 'admin' : (active ? 'vip' : 'free'),
        isSubscribed: active,
        subscriptionPlan: active ? 'yearly' : null,
        subscriptionExpiresAt: active ? reducedExpiry : null,
        subscribedAt: active ? user.subscribedAt : null,
      },
    })
    await tx.paymentOrder.update({
      where: { id: order.id },
      data: {
        status: 'REFUNDED',
        refundStatus: 'SUCCESS',
        refundNo: refundNo || order.refundNo,
        refundId: refundId || order.refundId,
        refundedAt: new Date(),
      },
    })
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
}

export function paymentConfigIsReady(): boolean {
  try {
    getConfig()
    return true
  } catch {
    return false
  }
}
