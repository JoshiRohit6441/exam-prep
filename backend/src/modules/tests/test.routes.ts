import { Router, Response } from 'express';
import { asyncHandler } from '../../middleware/errorHandler';
import { validate } from '../../middleware/validate';
import { authenticate, AuthRequest } from '../../middleware/auth';
import {
  generateTestSchema,
  saveAnswersSchema,
  paginationSchema,
  testIdSchema,
} from '../auth/auth.validation';
import {
  startTestGeneration,
  getTestById,
  getTestGenerationStatus,
  getTestGenerationQueue,
  saveAnswers,
  submitTest,
  getTestResult,
  listTests,
} from './test.service';
import { generatePDFReport } from '../pdf/pdf.service';

const router = Router();

router.use(authenticate);

router.post(
  '/generate',
  validate(generateTestSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { subject, questionCount, difficulty, topics } = req.body;
    const result = await startTestGeneration(
      req.userId!,
      subject,
      questionCount,
      difficulty,
      topics
    );
    res.status(202).json({ success: true, data: result });
  })
);

router.get(
  '/',
  validate(paginationSchema, 'query'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const result = await listTests(req.userId!, page, limit);
    res.json({ success: true, data: result });
  })
);

router.get(
  '/generation-queue',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const queue = await getTestGenerationQueue(req.userId!);
    res.json({ success: true, data: queue });
  })
);

// Legacy alias
router.get(
  '/queue',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const queue = await getTestGenerationQueue(req.userId!);
    res.json({ success: true, data: queue });
  })
);

router.get(
  '/:id/generation-status',
  validate(testIdSchema, 'params'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const testId = req.params.id as string;
    const status = await getTestGenerationStatus(testId, req.userId!);
    res.json({ success: true, data: status });
  })
);

router.get(
  '/:id',
  validate(testIdSchema, 'params'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const testId = req.params.id as string;
    const test = await getTestById(testId, req.userId!);
    res.json({ success: true, data: test });
  })
);

router.patch(
  '/:id/answers',
  validate(testIdSchema, 'params'),
  validate(saveAnswersSchema),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const testId = req.params.id as string;
    const result = await saveAnswers(testId, req.userId!, req.body.answers);
    res.json({ success: true, data: result });
  })
);

router.post(
  '/:id/submit',
  validate(testIdSchema, 'params'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const testId = req.params.id as string;
    const result = await submitTest(testId, req.userId!);
    res.json({ success: true, data: result });
  })
);

router.get(
  '/:id/result',
  validate(testIdSchema, 'params'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const testId = req.params.id as string;
    const result = await getTestResult(testId, req.userId!);
    res.json({ success: true, data: result });
  })
);

router.get(
  '/:id/report/pdf',
  validate(testIdSchema, 'params'),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const testId = req.params.id as string;
    const pdf = await generatePDFReport(testId, req.userId!);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="cds-test-report-${req.params.id}.pdf"`
    );
    res.send(pdf);
  })
);

export default router;
