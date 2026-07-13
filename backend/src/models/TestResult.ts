import mongoose, { Document, Schema, Types } from 'mongoose';
import { TestTopic, AnswerOption } from '@cds-ota/shared';

export interface IQuestionResult {
  questionId: string;
  questionText: string;
  options: Array<{ key: AnswerOption; text: string }>;
  selectedAnswer: AnswerOption | null;
  correctAnswer: AnswerOption;
  isCorrect: boolean;
  marksAwarded: number;
  explanation: string;
  topic: TestTopic;
}

export interface ITopicBreakdown {
  topic: TestTopic;
  total: number;
  correct: number;
  wrong: number;
  unattempted: number;
  accuracy: number;
}

export interface ITestResult extends Document {
  testId: Types.ObjectId;
  userId: Types.ObjectId;
  score: number;
  maxScore: number;
  percentage: number;
  totalQuestions: number;
  attempted: number;
  correct: number;
  wrong: number;
  unattempted: number;
  topicBreakdown: ITopicBreakdown[];
  questionResults: IQuestionResult[];
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  evaluatedAt: Date;
}

const topicBreakdownSchema = new Schema<ITopicBreakdown>(
  {
    topic: { type: String, required: true },
    total: { type: Number, required: true },
    correct: { type: Number, required: true },
    wrong: { type: Number, required: true },
    unattempted: { type: Number, required: true },
    accuracy: { type: Number, required: true },
  },
  { _id: false }
);

const questionResultSchema = new Schema<IQuestionResult>(
  {
    questionId: { type: String, required: true },
    questionText: { type: String, required: true },
    options: [{ key: String, text: String }],
    selectedAnswer: { type: String, enum: ['A', 'B', 'C', 'D', null] },
    correctAnswer: { type: String, enum: ['A', 'B', 'C', 'D'], required: true },
    isCorrect: { type: Boolean, required: true },
    marksAwarded: { type: Number, required: true },
    explanation: { type: String, required: true },
    topic: { type: String, required: true },
  },
  { _id: false }
);

const testResultSchema = new Schema<ITestResult>(
  {
    testId: { type: Schema.Types.ObjectId, ref: 'Test', required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    score: { type: Number, required: true },
    maxScore: { type: Number, required: true },
    percentage: { type: Number, required: true },
    totalQuestions: { type: Number, required: true },
    attempted: { type: Number, required: true },
    correct: { type: Number, required: true },
    wrong: { type: Number, required: true },
    unattempted: { type: Number, required: true },
    topicBreakdown: { type: [topicBreakdownSchema], required: true },
    questionResults: { type: [questionResultSchema], required: true },
    strengths: { type: [String], default: [] },
    weaknesses: { type: [String], default: [] },
    recommendations: { type: [String], default: [] },
    evaluatedAt: { type: Date, default: Date.now },
  },
  {
    toJSON: {
      transform: (_doc, ret) => {
        const obj = ret as Record<string, unknown>;
        obj.id = String(obj._id);
        delete obj._id;
        delete obj.__v;
        return obj;
      },
    },
  }
);

testResultSchema.index({ userId: 1, evaluatedAt: -1 });

export const TestResult = mongoose.model<ITestResult>('TestResult', testResultSchema);
