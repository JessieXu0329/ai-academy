import { Request, Response, Router } from 'express'
import { requireAdmin, requireAuth } from '../middleware/auth'
import { AuthenticatedRequest } from '../types'
import {
  applyRefundSuccess,
  createNativeOrder,
  createMiniOrder,
  decryptNotificationResource,
  getOrderStatus,
  handlePaymentSuccess,
  requestRefund,
  verifyPaymentNotification,
} from '../services/payment'

const router = Router()

function clientIp(req: Request): string | undefined {
  const forwarded = req.headers['x-forwarded-for']
  const value = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0]
  const ip = (value || req.socket.remoteAddress || '').trim().replace(/^::ffff:/, '')
  return ip && ip !== '::1' ? ip : undefined
}

function paymentError(res: Response, error: any, fallback: string) {
  console.error(fallback, error)
  const message = process.env.NODE_ENV === 'production' ? fallback : (error?.message || fallback)
  return res.status(500).json({ error: message, code: error?.code })
}

// 创建年度 VIP Native 支付订单。价格只由后端固定为 4900 分。
router.post('/native/orders', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const order = await createNativeOrder(req.user!.userId, clientIp(req))
    return res.status(201).json(order)
  } catch (error: any) {
    return paymentError(res, error, '创建微信支付订单失败')
  }
})

router.post('/mini/orders', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : ''
    if (!code) return res.status(400).json({ error: '缺少微信登录凭证 code' })
    return res.status(201).json(await createMiniOrder(req.user!.userId, code, clientIp(req)))
  } catch (error: any) {
    return paymentError(res, error, '创建小程序支付订单失败')
  }
})

// 前端轮询订单状态；后端会按频率限制主动向微信查单。
router.get('/native/orders/:orderId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const order = await getOrderStatus(req.user!.userId, req.params.orderId)
    if (!order) return res.status(404).json({ error: '支付订单不存在' })
    return res.status(200).json(order)
  } catch (error: any) {
    return paymentError(res, error, '查询微信支付订单失败')
  }
})

router.get('/mini/orders/:orderId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const order = await getOrderStatus(req.user!.userId, req.params.orderId)
    if (!order) return res.status(404).json({ error: '支付订单不存在' })
    return res.status(200).json(order)
  } catch (error: any) {
    return paymentError(res, error, '查询小程序支付订单失败')
  }
})

// 微信支付成功通知（公网 HTTPS 地址，不使用登录态）。
router.post('/wechat/notify', async (req: Request & { rawBody?: string }, res: Response) => {
  const rawBody = req.rawBody || JSON.stringify(req.body || {})
  try {
    if (!verifyPaymentNotification(req.headers as any, rawBody)) {
      return res.status(401).json({ code: 'FAIL', message: '签名验证失败' })
    }
    if (req.body?.event_type !== 'TRANSACTION.SUCCESS') return res.status(204).send()

    const transaction = decryptNotificationResource(req.body.resource)
    await handlePaymentSuccess(transaction, req.body.id)
    return res.status(204).send()
  } catch (error) {
    console.error('WeChat payment notification error:', error)
    return res.status(500).json({ code: 'FAIL', message: '回调处理失败' })
  }
})

// 微信退款结果通知；仅退款成功后撤销该订单对应的一年 VIP 时长。
router.post('/wechat/refund-notify', async (req: Request & { rawBody?: string }, res: Response) => {
  const rawBody = req.rawBody || JSON.stringify(req.body || {})
  try {
    if (!verifyPaymentNotification(req.headers as any, rawBody)) {
      return res.status(401).json({ code: 'FAIL', message: '签名验证失败' })
    }
    const refund = decryptNotificationResource(req.body.resource)
    if (req.body?.event_type === 'REFUND.SUCCESS' && refund.refund_status === 'SUCCESS') {
      await applyRefundSuccess(refund.out_trade_no, refund.out_refund_no, refund.refund_id)
    }
    return res.status(204).send()
  } catch (error) {
    console.error('WeChat refund notification error:', error)
    return res.status(500).json({ code: 'FAIL', message: '退款回调处理失败' })
  }
})

// 管理员退款入口。申请受理后等待退款成功回调再撤销 VIP。
router.post('/refund', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  const { orderId, reason } = req.body || {}
  if (!orderId) return res.status(400).json({ error: '订单号不能为空' })
  try {
    return res.status(200).json(await requestRefund(String(orderId), reason ? String(reason) : undefined))
  } catch (error: any) {
    return paymentError(res, error, '申请退款失败')
  }
})

export default router
