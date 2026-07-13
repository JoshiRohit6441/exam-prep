import { z } from 'zod';
import {
  CDS_TOPICS,
  CDS_ENGLISH_TOPICS,
  ALL_TEST_TOPICS,
  EXAM_SUBJECTS,
  type ExamSubject,
} from '@cds-ota/shared';

const gsTopicEnum = z.enum(CDS_TOPICS);
const englishTopicEnum = z.enum(CDS_ENGLISH_TOPICS);
const allTopicEnum = z.enum(ALL_TEST_TOPICS);

export const registerSchema = z.object({
  name: z.string().min(2).max(100).trim(),
  email: z.string().email().toLowerCase().trim(),
  password: z.string().min(6).max(128),
});

export const loginSchema = z.object({
  email: z.string().email().toLowerCase().trim(),
  password: z.string().min(1),
});

export const generateTestSchema = z
  .object({
    subject: z.enum(EXAM_SUBJECTS).default('general_studies'),
    questionCount: z.number().int().min(1).max(100),
    difficulty: z.enum(['easy', 'medium', 'hard']),
    topics: z.array(z.string()).min(1),
  })
  .superRefine((data, ctx) => {
    const validTopics: readonly string[] =
      data.subject === 'english' ? CDS_ENGLISH_TOPICS : CDS_TOPICS;
    for (const topic of data.topics) {
      if (!validTopics.includes(topic)) {
        ctx.addIssue({
          code: 'custom',
          message: `Invalid topic "${topic}" for ${data.subject}`,
          path: ['topics'],
        });
      }
    }
  });

export const saveAnswersSchema = z.object({
  answers: z.record(z.enum(['A', 'B', 'C', 'D']).nullable()),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const testIdSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid test ID'),
});

export const aiQuestionSchema = z.object({
  text: z.string().min(10),
  options: z
    .array(
      z.object({
        key: z.enum(['A', 'B', 'C', 'D']),
        text: z.string().min(1),
      })
    )
    .length(4),
  correctAnswer: z.enum(['A', 'B', 'C', 'D']),
  explanation: z.string().min(10),
  topic: allTopicEnum,
  subTopic: z.string().optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']),
});

export const aiResponseSchema = z.object({
  questions: z.array(aiQuestionSchema).min(1),
});

export const getTopicsSchemaForSubject = (subject: ExamSubject) =>
  subject === 'english' ? englishTopicEnum : gsTopicEnum;
