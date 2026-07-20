import { Router, Request, Response } from 'express';
import { recordDemandGap } from '../services/dify';

const router = Router();

// POST /api/demand - Submit a new scenario demand (used when AI Coach has no matches)
router.post('/', async (req: Request, res: Response) => {
  const { query } = req.body;

  if (query === undefined || query === null || String(query).trim() === '') {
    return res.status(400).json({ error: '需求内容不能为空' });
  }

  try {
    await recordDemandGap(String(query));
    return res.status(200).json({ success: true, message: '需求已记录' });
  } catch (err: any) {
    console.error('Record demand error:', err);
    return res.status(500).json({ error: '记录需求失败' });
  }
});

export default router;
