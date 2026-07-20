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

export default router;
