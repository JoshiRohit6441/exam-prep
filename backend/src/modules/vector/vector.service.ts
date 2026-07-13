import { v4 as uuidv4 } from 'uuid';
import { config } from '../../config';
import { getQdrantClient } from '../../config/qdrant';
import { getEmbeddingService } from './embedding.service';
import { IQuestion } from '../../models/Test';
import { logger } from '../../utils/logger';

export interface SimilarQuestion {
  questionId: string;
  score: number;
  text: string;
}

export const checkSimilarity = async (
  userId: string,
  questionText: string
): Promise<SimilarQuestion | null> => {
  const embeddingService = getEmbeddingService();
  const vector = await embeddingService.embed(questionText);
  const client = getQdrantClient();

  const results = await client.search(config.qdrant.collection, {
    vector,
    limit: 1,
    filter: {
      must: [{ key: 'userId', match: { value: userId } }],
    },
    score_threshold: config.qdrant.similarityThreshold,
  });

  if (results.length > 0) {
    return {
      questionId: results[0].payload?.questionId as string,
      score: results[0].score,
      text: results[0].payload?.text as string,
    };
  }
  return null;
};

export const indexQuestion = async (
  userId: string,
  testId: string,
  question: IQuestion
): Promise<string> => {
  const embeddingService = getEmbeddingService();
  const vector = await embeddingService.embed(question.text);
  const pointId = uuidv4();
  const client = getQdrantClient();

  await client.upsert(config.qdrant.collection, {
    wait: true,
    points: [
      {
        id: pointId,
        vector,
        payload: {
          userId,
          questionId: question.id,
          testId,
          topic: question.topic,
          text: question.text,
        },
      },
    ],
  });

  return pointId;
};

export const indexQuestionsBatch = async (
  userId: string,
  testId: string,
  questions: IQuestion[]
): Promise<void> => {
  const embeddingService = getEmbeddingService();
  const texts = questions.map((q) => q.text);
  const vectors = await embeddingService.embedBatch(texts);
  const client = getQdrantClient();

  const points = questions.map((q, i) => ({
    id: uuidv4(),
    vector: vectors[i],
    payload: {
      userId,
      questionId: q.id,
      testId,
      topic: q.topic,
      text: q.text,
    },
  }));

  await client.upsert(config.qdrant.collection, { wait: true, points });
  logger.info(`Indexed ${questions.length} questions in Qdrant for user ${userId}`);
};

export const filterDuplicateQuestions = async (
  userId: string,
  questions: IQuestion[]
): Promise<IQuestion[]> => {
  const filtered: IQuestion[] = [];

  for (const question of questions) {
    const similar = await checkSimilarity(userId, question.text);
    if (!similar) {
      filtered.push(question);
    } else {
      logger.debug('Filtered duplicate question', {
        userId,
        score: similar.score,
        questionText: question.text.substring(0, 50),
      });
    }
  }

  return filtered;
};
