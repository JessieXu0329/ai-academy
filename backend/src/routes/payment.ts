import { Router, Response } from 'express';
import { requireAuth } from '../middleware/auth';
import { AuthenticatedRequest } from '../types';
import { createMockOrder, handleMockPaymentSuccess } from '../services/payment';

const router = Router();

// POST /api/payment/checkout - Create a mock prepay subscription order
router.post('/checkout', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  const { planType } = req.body;

  if (planType !== 'monthly' && planType !== 'yearly') {
    return res.status(400).json({ error: '无效的订阅计划类型，可选值为 monthly 或 yearly' });
  }

  try {
    const orderDetails = await createMockOrder(userId, planType);
    return res.status(200).json(orderDetails);
  } catch (err: any) {
    console.error('Checkout error:', err);
    return res.status(500).json({ error: '创建支付订单失败' });
  }
});

// POST /api/payment/callback - Mock WeChat Pay webhook callback
router.post('/callback', async (req: Request | any, res: Response) => {
  const { orderId } = req.body;

  if (!orderId) {
    return res.status(400).json({ error: '订单 ID 不能为空' });
  }

  try {
    const success = await handleMockPaymentSuccess(orderId);
    if (success) {
      return res.status(200).json({ return_code: 'SUCCESS', return_msg: 'OK' });
    } else {
      return res.status(400).json({ return_code: 'FAIL', return_msg: '订单处理失败' });
    }
  } catch (err: any) {
    console.error('Payment callback error:', err);
    return res.status(500).json({ return_code: 'FAIL', return_msg: '服务器内部错误' });
  }
});

// POST /api/payment/cancel-subscription - Cancel VIP auto-renewal
router.post('/cancel-subscription', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  try {
    const prisma = require('../services/prisma').default;
    await prisma.user.update({
      where: { id: userId },
      data: { subscriptionPlan: 'canceled' },
    });
    return res.status(200).json({ message: '已成功取消包年自动续费，您的会员服务将在到期后自动停止。' });
  } catch (err: any) {
    console.error('Cancel subscription error:', err);
    return res.status(500).json({ error: '取消自动续费失败' });
  }
});

// POST /api/payment/resume-subscription - Resume VIP auto-renewal
router.post('/resume-subscription', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user!.userId;
  try {
    const prisma = require('../services/prisma').default;
    await prisma.user.update({
      where: { id: userId },
      data: { subscriptionPlan: 'yearly' },
    });
    return res.status(200).json({ message: '已成功恢复包年自动续费！' });
  } catch (err: any) {
    console.error('Resume subscription error:', err);
    return res.status(500).json({ error: '恢复自动续费失败' });
  }
});

export default router;
