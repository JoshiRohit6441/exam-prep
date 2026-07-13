import mongoose, { Document, Schema, Types } from 'mongoose';
import {
  ExamSubject,
  TestTopic,
  DifficultyLevel,
  TestStatus,
  AnswerOption,
  AIMetadata,
} from '@cds-ota/shared';

export interface IQuestionOption {
  key: AnswerOption;
  text: string;
}

export interface IQuestion {
  id: string;
  text: string;
  options: IQuestionOption[];
  correctAnswer: AnswerOption;
  explanation: string;
  topic: TestTopic;
  subTopic?: string;
  difficulty: DifficultyLevel;
  embeddingId?: string;
}

export interface ITestConfig {
  subject: ExamSubject;
  questionCount: number;
  difficulty: DifficultyLevel;
  topics: TestTopic[];
}

export interface ITest extends Document {
  userId: Types.ObjectId;
  config: ITestConfig;
  questions: IQuestion[];
  answers: Map<string, AnswerOption | null>;
  status: TestStatus;
  aiMetadata?: AIMetadata;
  score?: number;
  percentage?: number;
  submittedAt?: Date;
  createdAt: Date;
  testSeriesId?: string;
  generationError?: string;
}

const questionOptionSchema = new Schema<IQuestionOption>(
  {
    key: { type: String, enum: ['A', 'B', 'C', 'D'], required: true },
    text: { type: String, required: true },
  },
  { _id: false }
);

const questionSchema = new Schema<IQuestion>(
  {
    id: { type: String, required: true },
    text: { type: String, required: true },
    options: { type: [questionOptionSchema], required: true },
    correctAnswer: { type: String, enum: ['A', 'B', 'C', 'D'], required: true },
    explanation: { type: String, required: true },
    topic: { type: String, required: true },
    subTopic: { type: String },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true },
    embeddingId: { type: String },
  },
  { _id: false }
);

const testConfigSchema = new Schema<ITestConfig>(
  {
    subject: { type: String, enum: ['general_studies', 'english'], default: 'general_studies' },
    questionCount: { type: Number, required: true, min: 1, max: 100 },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true },
    topics: { type: [String], required: true },
  },
  { _id: false }
);

const testSchema = new Schema<ITest>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    config: { type: testConfigSchema, required: true },
    questions: { type: [questionSchema], required: true },
    answers: {
      type: Map,
      of: { type: String, enum: ['A', 'B', 'C', 'D', null], default: null },
      default: new Map(),
    },
    status: {
      type: String,
      enum: ['generating', 'in_progress', 'submitted', 'evaluated', 'failed'],
      default: 'in_progress',
    },
    aiMetadata: {
      provider: String,
      model: String,
      tokensUsed: Number,
      latencyMs: Number,
    },
    score: { type: Number },
    percentage: { type: Number },
    submittedAt: { type: Date },
    testSeriesId: { type: String },
    generationError: { type: String },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
    toJSON: {
      transform: (_doc, ret) => {
        const obj = ret as Record<string, unknown>;
        obj.id = String(obj._id);
        delete obj._id;
        delete obj.__v;
        if (obj.answers instanceof Map) {
          obj.answers = Object.fromEntries(obj.answers);
        }
        return obj;
      },
    },
  }
);

testSchema.index({ userId: 1, createdAt: -1 });
testSchema.index({ userId: 1, status: 1 });

export const Test = mongoose.model<ITest>('Test', testSchema);
