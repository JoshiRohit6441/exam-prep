import { Queue, Worker, Job } from 'bullmq';
import { config } from '../../config';
import { cacheSet, cacheGet, cacheDel } from '../../config/redis';
import { Test, IQuestion } from '../../models/Test';
import { generateQuestions } from '../ai/generation.service';
import { filterDuplicateQuestions } from '../vector/vector.service';
import { enqueueIndexing } from '../vector/indexing.queue';
import { ExamSubject, TestTopic, DifficultyLevel, AnswerOption } from '@cds-ota/shared';
import { logger } from '../../utils/logger';

interface GenerationJobData {
  testId: string;
  userId: string;
  subject: ExamSubject;
  questionCount: number;
  difficulty: DifficultyLevel;
  topics: TestTopic[];
}

interface ProgressData {
  message: string;
  generatedCount?: number;
  questionCount?: number;
  percentage: number;
  phase: string;
}

const connection = { url: config.redis.url };

let generationQueue: Queue<GenerationJobData> | null = null;
let generationWorker: Worker<GenerationJobData> | null = null;

const setGenerationProgress = async (testId: string, data: ProgressData) => {
  await cacheSet(`gen:progress:${testId}`, data, 3600);
};

export const getGenerationProgress = async (testId: string) => {
  return cacheGet<ProgressData>(`gen:progress:${testId}`);
};

const runWithAiProgress = async (
  testId: string,
  questionCount: number,
  fn: () => ReturnType<typeof generateQuestions>
) => {
  let pct = 12;
  const interval = setInterval(async () => {
    if (pct < 48) {
      pct += 3;
      await setGenerationProgress(testId, {
        message: 'AI is generating questions...',
        generatedCount: 0,
        questionCount,
        percentage: pct,
        phase: 'ai_generating',
      });
    }
  }, 4000);

  try {
    return await fn();
  } finally {
    clearInterval(interval);
  }
};

const processTestGeneration = async (job: Job<GenerationJobData>) => {
  const { testId, userId, subject, questionCount, difficulty, topics } = job.data;
  const test = await Test.findOne({ _id: testId, userId });

  if (!test) {
    logger.error('Generation job: test not found', { testId });
    return;
  }

  try {
    await setGenerationProgress(testId, {
      message: 'Starting AI question generation...',
      generatedCount: 0,
      questionCount,
      percentage: 10,
      phase: 'ai_generating',
    });

    const { questions: generated, aiMetadata } = await runWithAiProgress(
      testId,
      questionCount,
      () => generateQuestions(questionCount, difficulty, topics, subject)
    );

    await setGenerationProgress(testId, {
      message: 'Questions generated. Checking for duplicates...',
      generatedCount: generated.length,
      questionCount,
      percentage: 55,
      phase: 'dedup',
    });

    let finalQuestions = await filterDuplicateQuestions(userId, generated);

    await setGenerationProgress(testId, {
      message: 'Filtering duplicate questions...',
      generatedCount: finalQuestions.length,
      questionCount,
      percentage: 68,
      phase: 'dedup',
    });

    let regenAttempts = 0;
    while (finalQuestions.length < questionCount && regenAttempts < 5) {
      regenAttempts++;
      const deficit = questionCount - finalQuestions.length;
      logger.info(`Regenerating ${deficit} questions after dedup filter`, {
        testId,
        attempt: regenAttempts,
      });
      await setGenerationProgress(testId, {
        message: `Regenerating ${deficit} additional unique questions...`,
        generatedCount: finalQuestions.length,
        questionCount,
        percentage: 75,
        phase: 'regenerating',
      });
      const { questions: extra } = await generateQuestions(deficit, difficulty, topics, subject);
      const filteredExtra = await filterDuplicateQuestions(userId, extra);
      finalQuestions = [...finalQuestions, ...filteredExtra];
    }

    finalQuestions = finalQuestions.slice(0, questionCount);

    if (finalQuestions.length === 0) {
      throw new Error('Failed to generate unique questions. Try different topics.');
    }

    await setGenerationProgress(testId, {
      message: 'Saving test paper...',
      generatedCount: finalQuestions.length,
      questionCount,
      percentage: 92,
      phase: 'saving',
    });

    const answersMap = new Map<string, AnswerOption | null>();
    finalQuestions.forEach((q) => answersMap.set(q.id, null));

    test.questions = finalQuestions;
    test.answers = answersMap;
    test.status = 'in_progress';
    test.aiMetadata = aiMetadata as typeof test.aiMetadata;
    test.generationError = undefined;
    await test.save();

    await cacheSet(`test:${testId}`, test.toJSON(), config.cache.testSessionTtl);
    await enqueueIndexing(userId, testId, finalQuestions);
    await cacheDel(`gen:progress:${testId}`);

    logger.info('Test generation completed', {
      testId,
      questionCount: finalQuestions.length,
    });
  } catch (error) {
    const message = (error as Error).message;
    logger.error('Test generation failed', { testId, error: message });

    test.status = 'failed';
    test.generationError = message;
    await test.save();

    await setGenerationProgress(testId, {
      message: 'Generation failed',
      generatedCount: 0,
      questionCount,
      percentage: 0,
      phase: 'failed',
    });

    throw error;
  }
};

export const getGenerationQueue = (): Queue<GenerationJobData> => {
  if (!generationQueue) {
    generationQueue = new Queue<GenerationJobData>('test-generation', {
      connection,
      defaultJobOptions: {
        attempts: 1,
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    });
  }
  return generationQueue;
};

export const startGenerationWorker = (): void => {
  if (generationWorker) return;

  generationWorker = new Worker<GenerationJobData>(
    'test-generation',
    processTestGeneration,
    { connection, concurrency: 2 }
  );

  generationWorker.on('failed', (job, err) => {
    logger.error('Generation job failed', { jobId: job?.id, error: err.message });
  });
};

export const enqueueTestGeneration = async (
  testId: string,
  userId: string,
  subject: ExamSubject,
  questionCount: number,
  difficulty: DifficultyLevel,
  topics: TestTopic[]
): Promise<void> => {
  const queue = getGenerationQueue();
  await queue.add('generate-test', {
    testId,
    userId,
    subject,
    questionCount,
    difficulty,
    topics,
  });
};
