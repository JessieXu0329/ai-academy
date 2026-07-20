import prisma from './prisma'

interface MockOrderResult {
  orderId: string
  prepayId: string
  codeUrl: string
  amount: number
}

export const pendingMockOrders: Map<string, { userId: string; planType: string; amount: number }> = new Map()

export async function createMockOrder(userId: string, planType: string): Promise<MockOrderResult> {
  const orderId = 'MOCK_ORD_' + Math.random().toString(36).substr(2, 9).toUpperCase()
  const prepayId = 'wx_prepay_' + Math.random().toString(36).substr(2, 15)

  const amount = planType === 'yearly' ? 199.0 : 29.9
  const codeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=wechat://pay/prepay_id=${prepayId}`

  pendingMockOrders.set(orderId, { userId, planType, amount })

  return { orderId, prepayId, codeUrl, amount }
}

export async function handleMockPaymentSuccess(orderId: string): Promise<boolean> {
  const order = pendingMockOrders.get(orderId)
  if (!order) {
    console.error(`Mock Payment: Order not found: ${orderId}`)
    return false
  }

  const { userId, planType } = order

  try {
    const now = new Date()
    const expiresAt = planType === 'yearly'
      ? new Date(now.getFullYear() + 1, now.getMonth(), now.getDate())
      : new Date(now.getFullYear(), now.getMonth() + 1, now.getDate())

    await prisma.user.update({
      where: { id: userId },
      data: {
        isSubscribed: true,
        subscriptionPlan: planType,
        subscribedAt: now,
      },
    })

    pendingMockOrders.delete(orderId)
    return true
  } catch (err) {
    console.error('Failed to update user subscription:', err)
    return false
  }
}
