import { Router, Response } from 'express';
import { asyncHandler } from '../../middleware/errorHandler';
import { authenticate, AuthRequest } from '../../middleware/auth';
import { getAnalyticsOverview, getTopicTrends } from './analytics.service';

const router = Router();

router.use(authenticate);

router.get(
  '/overview',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const overview = await getAnalyticsOverview(req.userId!);
    res.json({ success: true, data: overview });
  })
);

router.get(
  '/topics',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const trends = await getTopicTrends(req.userId!);
    res.json({ success: true, data: trends });
  })
);

export default router;
