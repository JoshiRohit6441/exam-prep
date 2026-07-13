import { Test, ITest, IQuestion } from '../../models/Test';
import { TestResult } from '../../models/TestResult';
import { NotFoundError, AppError, RateLimitError } from '../../utils/AppError';
import { enqueueTestGeneration, getGenerationProgress } from './generation.queue';
import { evaluateTest } from '../evaluation/evaluation.service';
import { cacheGet, cacheSet, cacheDel } from '../../config/redis';
import { config } from '../../config';
import { ExamSubject, TestTopic, DifficultyLevel, AnswerOption, TestStatus } from '@cds-ota/shared';

const GENERATION_WINDOW_MS = 60 * 60 * 1000;

export const assertGenerationQuota = async (userId: string): Promise<void> => {
  const limit = config.rateLimit.generationPerHour;
  const since = new Date(Date.now() - GENERATION_WINDOW_MS);

  const recentCount = await Test.countDocuments({
    userId,
    createdAt: { $gte: since },
  });

  if (recentCount >= limit) {
    throw new RateLimitError(
      `You can only generate ${limit} tests per hour. Please wait before creating another.`
    );
  }
};

export const startTestGeneration = async (
  userId: string,
  subject: ExamSubject,
  questionCount: number,
  difficulty: DifficultyLevel,
  topics: TestTopic[]
) => {
  await assertGenerationQuota(userId);

  const test = await Test.create({
    userId,
    config: { subject, questionCount, difficulty, topics },
    questions: [],
    answers: new Map(),
    status: 'generating',
  });

  const testId = test._id.toString();

  await cacheSet(
    `gen:progress:${testId}`,
    {
      message: 'Queued — waiting to start...',
      generatedCount: 0,
      questionCount,
      percentage: 5,
      phase: 'queued',
    },
    3600
  );

  await enqueueTestGeneration(testId, userId, subject, questionCount, difficulty, topics);

  return {
    id: testId,
    status: 'generating' as TestStatus,
    config: test.config,
    message: 'Test generation started in background. You can leave this page and return later.',
    createdAt: test.createdAt.toISOString(),
  };
};

export const getTestGenerationStatus = async (testId: string, userId: string) => {
  const test = await Test.findOne({ _id: testId, userId });
  if (!test) throw new NotFoundError('Test not found');

  const progress = await getGenerationProgress(testId);

  return buildGenerationStatus(test, progress);
};

export const getTestGenerationQueue = async (userId: string) => {
  const tests = await Test.find({
    userId,
    status: { $in: ['generating', 'failed'] },
  })
    .sort({ createdAt: -1 })
    .limit(20);

  const items = await Promise.all(
    tests.map(async (test) => {
      const progress = await getGenerationProgress(test._id.toString());
      return buildGenerationStatus(test, progress);
    })
  );

  const active = items.filter((t) => t.status === 'generating');
  const failed = items.filter((t) => t.status === 'failed');

  return { active, failed, total: items.length, shouldPoll: active.length > 0 };
};

const buildGenerationStatus = (
  test: InstanceType<typeof Test>,
  progress: Awaited<ReturnType<typeof getGenerationProgress>>
) => {
  const questionCount = test.config.questionCount;
  const generatedCount = test.questions.length || progress?.generatedCount || 0;

  let percentage = progress?.percentage ?? 5;
  let message = progress?.message || getStatusMessage(test.status);
  let phase = progress?.phase;

  if (test.status === 'in_progress') {
    percentage = 100;
    message = 'Test is ready to take!';
    phase = 'complete';
  } else if (test.status === 'failed') {
    percentage = progress?.percentage ?? 0;
    message = test.generationError || 'Generation failed';
    phase = 'failed';
  } else if (test.status === 'generating' && !progress) {
    percentage = 8;
    message = 'Queued — waiting to start...';
    phase = 'queued';
  }

  return {
    testId: test._id.toString(),
    status: test.status as TestStatus,
    message,
    questionCount,
    generatedCount,
    percentage: Math.min(100, Math.max(0, Math.round(percentage))),
    phase,
    config: test.config,
    createdAt: test.createdAt.toISOString(),
    error: test.generationError,
  };
};

const getStatusMessage = (status: string): string => {
  switch (status) {
    case 'generating':
      return 'Generating your test paper...';
    case 'in_progress':
      return 'Test is ready to take!';
    case 'failed':
      return 'Generation failed';
    default:
      return status;
  }
};

export const getTestById = async (testId: string, userId: string, includeAnswers = false) => {
  const cached = await cacheGet<ITest>(`test:${testId}`);
  const test = cached || (await Test.findOne({ _id: testId, userId }));

  if (!test) throw new NotFoundError('Test not found');

  if (test.status === 'generating') {
    return {
      id: test._id.toString(),
      userId: test.userId.toString(),
      config: test.config,
      questions: [],
      answers: {},
      status: 'generating',
      createdAt: test.createdAt.toISOString(),
      message: 'Test is still being generated. Please check back shortly.',
    };
  }

  if (test.status === 'failed') {
    throw new AppError(test.generationError || 'Test generation failed', 400);
  }

  const testObj = test.toJSON ? test.toJSON() : test;

  if (!includeAnswers) {
    const sanitized = { ...testObj } as Record<string, unknown>;
    sanitized.questions = (testObj.questions as IQuestion[]).map((q) => {
      const { correctAnswer, explanation, embeddingId, ...rest } = q;
      void correctAnswer;
      void explanation;
      void embeddingId;
      return rest;
    });
    return sanitized;
  }

  return testObj;
};

export const saveAnswers = async (
  testId: string,
  userId: string,
  answers: Record<string, AnswerOption | null>
) => {
  const test = await Test.findOne({ _id: testId, userId });
  if (!test) throw new NotFoundError('Test not found');
  if (test.status === 'generating') {
    throw new AppError('Test is still being generated. Please wait.', 400);
  }
  if (test.status !== 'in_progress') {
    throw new AppError('Test is no longer in progress', 400);
  }

  const answersMap: Map<string, AnswerOption | null> =
    test.answers instanceof Map
      ? test.answers
      : new Map(Object.entries(test.answers || {}) as [string, AnswerOption | null][]);

  for (const [qId, answer] of Object.entries(answers)) {
    if (test.questions.some((q) => q.id === qId)) {
      answersMap.set(qId, answer);
    }
  }

  test.answers = answersMap;
  await test.save();
  await cacheTest(test);

  const answeredCount = Array.from(answersMap.values()).filter((a) => a !== null).length;
  return { saved: true, answeredCount };
};

export const submitTest = async (testId: string, userId: string) => {
  const test = await Test.findOne({ _id: testId, userId });
  if (!test) throw new NotFoundError('Test not found');
  if (test.status !== 'in_progress') {
    throw new AppError('Test already submitted', 400);
  }

  test.status = 'submitted';
  await test.save();

  const result = await evaluateTest(test);
  await cacheDel(`test:${testId}`);
  await cacheDel(`analytics:overview:${userId}`);

  return {
    testId: test._id.toString(),
    score: result.score,
    percentage: result.percentage,
    correct: result.correct,
    wrong: result.wrong,
    unattempted: result.unattempted,
  };
};

export const getTestResult = async (testId: string, userId: string) => {
  const test = await Test.findOne({ _id: testId, userId });
  if (!test) throw new NotFoundError('Test not found');
  if (test.status !== 'evaluated') {
    throw new AppError('Test has not been evaluated yet', 400);
  }

  const result = await TestResult.findOne({ testId });
  if (!result) throw new NotFoundError('Result not found');
  return result;
};

export const listTests = async (userId: string, page: number, limit: number) => {
  const skip = (page - 1) * limit;
  const [tests, total] = await Promise.all([
    Test.find({ userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select('config status score percentage createdAt submittedAt generationError'),
    Test.countDocuments({ userId }),
  ]);

  return {
    items: tests,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
};

const cacheTest = async (test: ITest) => {
  await cacheSet(`test:${test._id}`, test.toJSON(), config.cache.testSessionTtl);
};
