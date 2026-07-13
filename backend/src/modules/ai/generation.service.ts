import { v4 as uuidv4 } from 'uuid';
import { ExamSubject, TestTopic, DifficultyLevel } from '@cds-ota/shared';
import { getLLMProvider } from './llm.factory';
import { buildSystemPrompt, buildUserPrompt } from './prompt.template';
import { aiResponseSchema } from '../auth/auth.validation';
import { IQuestion } from '../../models/Test';
import { logger } from '../../utils/logger';
import { AppError } from '../../utils/AppError';

const MAX_RETRIES = 2;
const BATCH_SIZE = 10;
const MAX_TOP_UP_ROUNDS = 12;

export interface GenerationResult {
  questions: IQuestion[];
  aiMetadata: {
    provider: string;
    model: string;
    tokensUsed?: number;
    latencyMs: number;
  };
}

const mapValidatedQuestions = (
  raw: Array<{
    text: string;
    options: { key: 'A' | 'B' | 'C' | 'D'; text: string }[];
    correctAnswer: 'A' | 'B' | 'C' | 'D';
    explanation: string;
    topic: TestTopic;
    subTopic?: string;
    difficulty: DifficultyLevel;
  }>
): IQuestion[] =>
  raw.map((q) => ({
    id: uuidv4(),
    text: q.text,
    options: q.options,
    correctAnswer: q.correctAnswer,
    explanation: q.explanation,
    topic: q.topic,
    subTopic: q.subTopic,
    difficulty: q.difficulty,
  }));

const fetchQuestionBatch = async (
  questionCount: number,
  difficulty: DifficultyLevel,
  topics: TestTopic[],
  subject: ExamSubject
): Promise<GenerationResult> => {
  const provider = getLLMProvider();
  const systemPrompt = buildSystemPrompt(subject);
  const userPrompt = buildUserPrompt(questionCount, difficulty, topics, subject);

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= MAX_RETRIES + 1; attempt++) {
    try {
      logger.info(`AI batch attempt ${attempt}`, { questionCount, difficulty, topics });

      const result = await provider.complete({
        systemPrompt,
        userPrompt:
          attempt > 1
            ? `${userPrompt}\n\nIMPORTANT: Return valid JSON with a "questions" array. Include as many complete questions as possible (target: ${questionCount}).`
            : userPrompt,
        temperature: attempt > 1 ? 0.5 : 0.7,
        maxTokens: Math.min(16000, 1200 * questionCount + 2000),
      });

      const parsed = JSON.parse(result.content);
      const validated = aiResponseSchema.parse(parsed);

      if (validated.questions.length === 0) {
        throw new AppError('AI returned no valid questions', 500);
      }

      const questions = mapValidatedQuestions(validated.questions.slice(0, questionCount));

      if (questions.length < questionCount) {
        logger.warn(`AI returned ${questions.length}/${questionCount} questions in batch`, {
          questionCount,
          received: questions.length,
        });
      }

      return {
        questions,
        aiMetadata: {
          provider: provider.name,
          model: result.model,
          tokensUsed: result.tokensUsed,
          latencyMs: result.latencyMs,
        },
      };
    } catch (error) {
      lastError = error as Error;
      logger.warn(`AI batch attempt ${attempt} failed`, { error: lastError.message });
      if (attempt > MAX_RETRIES) break;
    }
  }

  throw new AppError(
    `Failed to generate question batch after ${MAX_RETRIES + 1} attempts: ${lastError?.message}`,
    500
  );
};

const pickBatchSize = (remaining: number): number => {
  if (remaining <= 5) return remaining;
  if (remaining <= 15) return Math.min(8, remaining);
  return Math.min(BATCH_SIZE, remaining);
};

export const generateQuestions = async (
  questionCount: number,
  difficulty: DifficultyLevel,
  topics: TestTopic[],
  subject: ExamSubject = 'general_studies'
): Promise<GenerationResult> => {
  const collected: IQuestion[] = [];
  let aiMetadata: GenerationResult['aiMetadata'] = {
    provider: 'unknown',
    model: 'unknown',
    latencyMs: 0,
  };

  let round = 0;
  while (collected.length < questionCount && round < MAX_TOP_UP_ROUNDS) {
    round++;
    const remaining = questionCount - collected.length;
    const batchSize = pickBatchSize(remaining);

    const batch = await fetchQuestionBatch(batchSize, difficulty, topics, subject);
    collected.push(...batch.questions);
    aiMetadata = batch.aiMetadata;

    logger.info('Question generation progress', {
      collected: collected.length,
      target: questionCount,
      round,
    });
  }

  if (collected.length < questionCount) {
    throw new AppError(
      `Could only generate ${collected.length} of ${questionCount} questions after ${round} rounds`,
      500
    );
  }

  return {
    questions: collected.slice(0, questionCount),
    aiMetadata,
  };
};
