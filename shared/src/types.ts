export const EXAM_SUBJECTS = ['general_studies', 'english'] as const;
export type ExamSubject = (typeof EXAM_SUBJECTS)[number];

export const EXAM_SUBJECT_LABELS: Record<ExamSubject, string> = {
  general_studies: 'General Studies',
  english: 'English',
};

export const CDS_TOPICS = [
  'History',
  'Polity',
  'Geography',
  'Economy',
  'Science',
  'Current Affairs',
] as const;

export type CDSTopic = (typeof CDS_TOPICS)[number];

export const TOPIC_SUBTOPICS: Record<CDSTopic, string[]> = {
  History: ['Ancient India', 'Medieval India', 'Modern India', 'World History'],
  Polity: ['Constitution', 'Parliament', 'Judiciary', 'Governance'],
  Geography: ['Physical Geography', 'Indian Geography', 'World Geography', 'Environment'],
  Economy: ['Indian Economy', 'Budget', 'Banking', 'Government Schemes'],
  Science: ['Physics', 'Chemistry', 'Biology', 'Technology'],
  'Current Affairs': ['National', 'International', 'Defence', 'Sports'],
};

export const CDS_ENGLISH_TOPICS = [
  'Vocabulary',
  'Grammar',
  'Comprehension',
  'Idioms & Phrases',
  'Sentence Improvement',
  'Spotting Errors',
  'Fill in the Blanks',
  'Cloze Test',
  'Para Jumbles',
  'Word Usage',
] as const;

export type EnglishTopic = (typeof CDS_ENGLISH_TOPICS)[number];

export const ENGLISH_TOPIC_SUBTOPICS: Record<EnglishTopic, string[]> = {
  Vocabulary: ['Synonyms', 'Antonyms', 'One Word Substitution', 'Spelling', 'Homophones'],
  Grammar: ['Tenses', 'Articles', 'Prepositions', 'Voice', 'Narration', 'Subject-Verb Agreement'],
  Comprehension: ['Passage Reading', 'Inference', 'Main Idea', 'Tone & Style', "Author's View"],
  'Idioms & Phrases': ['Idiom Meaning', 'Phrase Usage', 'Contextual Meaning'],
  'Sentence Improvement': ['Sentence Correction', 'Better Alternative', 'Clarity & Conciseness'],
  'Spotting Errors': ['Grammar Errors', 'Spelling Errors', 'Part Identification'],
  'Fill in the Blanks': ['Single Blank', 'Multiple Blanks', 'Context-based Blanks'],
  'Cloze Test': ['Passage Blanks', 'Grammar Cloze', 'Vocabulary Cloze'],
  'Para Jumbles': ['Sentence Ordering', 'Paragraph Coherence', 'Opening/Closing Sentences'],
  'Word Usage': ['Appropriate Word', 'Confusing Pairs', 'Phrasal Verbs'],
};

export type TestTopic = CDSTopic | EnglishTopic;

export const SUBJECT_TOPICS: Record<ExamSubject, readonly TestTopic[]> = {
  general_studies: CDS_TOPICS,
  english: CDS_ENGLISH_TOPICS,
};

export const ALL_TEST_TOPICS = [...CDS_TOPICS, ...CDS_ENGLISH_TOPICS] as const;

export const getTopicsForSubject = (subject: ExamSubject): readonly TestTopic[] =>
  SUBJECT_TOPICS[subject];

export const getSubtopicsForTopic = (subject: ExamSubject, topic: TestTopic): string[] => {
  if (subject === 'english') {
    return ENGLISH_TOPIC_SUBTOPICS[topic as EnglishTopic] ?? [];
  }
  return TOPIC_SUBTOPICS[topic as CDSTopic] ?? [];
};

export const DIFFICULTY_LEVELS = ['easy', 'medium', 'hard'] as const;
export type DifficultyLevel = (typeof DIFFICULTY_LEVELS)[number];

export const TEST_STATUSES = ['generating', 'in_progress', 'submitted', 'evaluated', 'failed'] as const;
export type TestStatus = (typeof TEST_STATUSES)[number];

export const ANSWER_OPTIONS = ['A', 'B', 'C', 'D'] as const;
export type AnswerOption = (typeof ANSWER_OPTIONS)[number];

export const CDS_MARKING = {
  CORRECT: 1,
  WRONG: -1 / 3,
  UNATTEMPTED: 0,
} as const;

export const ANALYTICS_THRESHOLDS = {
  STRENGTH_ACCURACY: 70,
  WEAKNESS_ACCURACY: 50,
} as const;

export const MAX_QUESTIONS = 100;
export const MIN_QUESTIONS = 1;
export const SIMILARITY_THRESHOLD_DEFAULT = 0.85;
export const GENERATION_RATE_LIMIT_PER_HOUR = 2;

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface TestConfig {
  subject: ExamSubject;
  questionCount: number;
  difficulty: DifficultyLevel;
  topics: TestTopic[];
}

export interface QuestionOption {
  key: AnswerOption;
  text: string;
}

export interface GeneratedQuestion {
  id: string;
  text: string;
  options: QuestionOption[];
  correctAnswer: AnswerOption;
  explanation: string;
  topic: TestTopic;
  subTopic?: string;
  difficulty: DifficultyLevel;
}

export interface TestPaper {
  id: string;
  userId: string;
  config: TestConfig;
  questions: GeneratedQuestion[];
  answers: Record<string, AnswerOption | null>;
  status: TestStatus;
  createdAt: string;
  submittedAt?: string;
}

export interface QuestionResult {
  questionId: string;
  questionText: string;
  options: QuestionOption[];
  selectedAnswer: AnswerOption | null;
  correctAnswer: AnswerOption;
  isCorrect: boolean;
  marksAwarded: number;
  explanation: string;
  topic: TestTopic;
}

export interface TopicBreakdown {
  topic: TestTopic;
  total: number;
  correct: number;
  wrong: number;
  unattempted: number;
  accuracy: number;
}

export interface TestResult {
  testId: string;
  score: number;
  maxScore: number;
  percentage: number;
  totalQuestions: number;
  attempted: number;
  correct: number;
  wrong: number;
  unattempted: number;
  topicBreakdown: TopicBreakdown[];
  questionResults: QuestionResult[];
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  evaluatedAt: string;
}

export interface AnalyticsOverview {
  totalTests: number;
  averageScore: number;
  averageAccuracy: number;
  bestScore: number;
  recentTests: Array<{
    testId: string;
    score: number;
    percentage: number;
    createdAt: string;
    subject: ExamSubject;
    topics: TestTopic[];
  }>;
}

export interface TopicTrend {
  topic: TestTopic;
  testsAttempted: number;
  averageAccuracy: number;
  trend: 'improving' | 'declining' | 'stable';
}

export interface AIMetadata {
  provider: string;
  model: string;
  tokensUsed?: number;
  latencyMs: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface TestGenerationStatus {
  testId: string;
  status: TestStatus;
  message: string;
  questionCount: number;
  generatedCount: number;
  percentage: number;
  phase?: string;
  config?: TestConfig;
  createdAt?: string;
  error?: string;
}

export interface TestGenerationQueueResponse {
  active: TestGenerationStatus[];
  failed: TestGenerationStatus[];
  total: number;
  shouldPoll: boolean;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
