import { Queue, Worker, Job } from 'bullmq';
import { config } from '../../config';
import { indexQuestionsBatch } from './vector.service';
import { IQuestion } from '../../models/Test';
import { logger } from '../../utils/logger';

interface IndexJobData {
  userId: string;
  testId: string;
  questions: IQuestion[];
}

const connection = { url: config.redis.url };

let indexQueue: Queue<IndexJobData> | null = null;
let indexWorker: Worker<IndexJobData> | null = null;

export const getIndexQueue = (): Queue<IndexJobData> => {
  if (!indexQueue) {
    indexQueue = new Queue<IndexJobData>('question-indexing', {
      connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    });
  }
  return indexQueue;
};

export const startIndexWorker = (): void => {
  if (indexWorker) return;

  indexWorker = new Worker<IndexJobData>(
    'question-indexing',
    async (job: Job<IndexJobData>) => {
      const { userId, testId, questions } = job.data;
      await indexQuestionsBatch(userId, testId, questions);
      logger.info(`Background indexing completed for test ${testId}`);
    },
    { connection }
  );

  indexWorker.on('failed', (job, err) => {
    logger.error('Indexing job failed', { jobId: job?.id, error: err.message });
  });
};

export const enqueueIndexing = async (
  userId: string,
  testId: string,
  questions: IQuestion[]
): Promise<void> => {
  const queue = getIndexQueue();
  await queue.add('index-questions', { userId, testId, questions });
};
