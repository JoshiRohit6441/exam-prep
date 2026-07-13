import {
  CDS_MARKING,
  ANALYTICS_THRESHOLDS,
  ExamSubject,
  EXAM_SUBJECT_LABELS,
  AnswerOption,
} from '@cds-ota/shared';
import { ITest, IQuestion } from '../../models/Test';
import {
  ITestResult,
  IQuestionResult,
  ITopicBreakdown,
  TestResult,
} from '../../models/TestResult';
import { getLLMProvider } from '../ai/llm.factory';
import { logger } from '../../utils/logger';

export const calculateMarks = (
  selected: AnswerOption | null,
  correct: AnswerOption
): number => {
  if (selected === null) return CDS_MARKING.UNATTEMPTED;
  if (selected === correct) return CDS_MARKING.CORRECT;
  return CDS_MARKING.WRONG;
};

export const evaluateTest = async (test: ITest): Promise<ITestResult> => {
  const questionResults: IQuestionResult[] = test.questions.map((q) => {
    const answers = test.answers instanceof Map
      ? test.answers
      : new Map(Object.entries(test.answers || {}));
    const selected = (answers.get(q.id) as AnswerOption | null) ?? null;
    const isCorrect = selected === q.correctAnswer;
    const marksAwarded = calculateMarks(selected, q.correctAnswer);

    return {
      questionId: q.id,
      questionText: q.text,
      options: q.options,
      selectedAnswer: selected,
      correctAnswer: q.correctAnswer,
      isCorrect,
      marksAwarded,
      explanation: q.explanation,
      topic: q.topic,
    };
  });

  const correct = questionResults.filter((r) => r.isCorrect).length;
  const wrong = questionResults.filter((r) => r.selectedAnswer !== null && !r.isCorrect).length;
  const unattempted = questionResults.filter((r) => r.selectedAnswer === null).length;
  const attempted = correct + wrong;
  const score = questionResults.reduce((sum, r) => sum + r.marksAwarded, 0);
  const maxScore = test.questions.length * CDS_MARKING.CORRECT;
  const percentage = maxScore > 0 ? Math.round((score / maxScore) * 10000) / 100 : 0;

  const topicBreakdown = calculateTopicBreakdown(questionResults);
  const { strengths, weaknesses } = analyzeStrengthsWeaknesses(topicBreakdown);
  const subject = test.config.subject || 'general_studies';
  const recommendations = await generateRecommendations(weaknesses, topicBreakdown, subject);

  const result = await TestResult.create({
    testId: test._id,
    userId: test.userId,
    score: Math.round(score * 100) / 100,
    maxScore,
    percentage,
    totalQuestions: test.questions.length,
    attempted,
    correct,
    wrong,
    unattempted,
    topicBreakdown,
    questionResults,
    strengths,
    weaknesses,
    recommendations,
    evaluatedAt: new Date(),
  });

  test.status = 'evaluated';
  test.score = result.score;
  test.percentage = result.percentage;
  test.submittedAt = new Date();
  await test.save();

  return result;
};

const calculateTopicBreakdown = (results: IQuestionResult[]): ITopicBreakdown[] => {
  const topicMap = new Map<string, ITopicBreakdown>();

  for (const result of results) {
    if (!topicMap.has(result.topic)) {
      topicMap.set(result.topic, {
        topic: result.topic,
        total: 0,
        correct: 0,
        wrong: 0,
        unattempted: 0,
        accuracy: 0,
      });
    }
    const entry = topicMap.get(result.topic)!;
    entry.total++;
    if (result.selectedAnswer === null) entry.unattempted++;
    else if (result.isCorrect) entry.correct++;
    else entry.wrong++;
  }

  for (const [, entry] of topicMap) {
    const attempted = entry.correct + entry.wrong;
    entry.accuracy = attempted > 0 ? Math.round((entry.correct / attempted) * 10000) / 100 : 0;
  }

  return Array.from(topicMap.values());
};

const analyzeStrengthsWeaknesses = (breakdown: ITopicBreakdown[]) => {
  const strengths: string[] = [];
  const weaknesses: string[] = [];

  for (const topic of breakdown) {
    if (topic.total === 0) continue;
    if (topic.accuracy >= ANALYTICS_THRESHOLDS.STRENGTH_ACCURACY) {
      strengths.push(topic.topic);
    } else if (topic.accuracy < ANALYTICS_THRESHOLDS.WEAKNESS_ACCURACY) {
      weaknesses.push(topic.topic);
    }
  }

  return { strengths, weaknesses };
};

const generateRecommendations = async (
  weaknesses: string[],
  breakdown: ITopicBreakdown[],
  subject: ExamSubject
): Promise<string[]> => {
  if (weaknesses.length === 0) {
    return ['Great performance! Continue practicing across all topics to maintain consistency.'];
  }

  try {
    const provider = getLLMProvider();
    const weakDetails = breakdown
      .filter((b) => weaknesses.includes(b.topic))
      .map((b) => `${b.topic}: ${b.accuracy}% accuracy (${b.correct}/${b.total} correct)`)
      .join('\n');

    const result = await provider.complete({
      systemPrompt: 'You are a CDS exam preparation coach. Provide concise, actionable study recommendations.',
      userPrompt: `Based on these weak areas from a CDS OTA ${EXAM_SUBJECT_LABELS[subject]} practice test:\n${weakDetails}\n\nProvide exactly 3 specific, actionable study recommendations. Return JSON: { "recommendations": ["...", "...", "..."] }`,
      temperature: 0.6,
      maxTokens: 1000,
    });

    const parsed = JSON.parse(result.content);
    if (Array.isArray(parsed.recommendations)) {
      return parsed.recommendations.slice(0, 5);
    }
  } catch (error) {
    logger.warn('Failed to generate AI recommendations', { error: (error as Error).message });
  }

  return weaknesses.map(
    (w) => `Focus on ${w}: Review core concepts, practice more MCQs, and refer to standard reference books.`
  );
};
