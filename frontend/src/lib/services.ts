import api from './api';
import type {
  UserProfile,
  TestPaper,
  TestResult,
  AnalyticsOverview,
  TopicTrend,
  PaginatedResponse,
  DifficultyLevel,
  ExamSubject,
  TestTopic,
  AnswerOption,
  TestGenerationStatus,
  TestGenerationQueueResponse,
} from '@cds-ota/shared';

export interface StartGenerationResponse {
  id: string;
  status: string;
  config: TestPaper['config'];
  message: string;
  createdAt: string;
}

export const authApi = {
  register: (name: string, email: string, password: string) =>
    api.post<{ success: boolean; data: { user: UserProfile; token: string } }>(
      '/auth/register',
      { name, email, password }
    ),
  login: (email: string, password: string) =>
    api.post<{ success: boolean; data: { user: UserProfile; token: string } }>(
      '/auth/login',
      { email, password }
    ),
  me: () => api.get<{ success: boolean; data: UserProfile }>('/auth/me'),
};

export const testApi = {
  generate: (
    subject: ExamSubject,
    questionCount: number,
    difficulty: DifficultyLevel,
    topics: TestTopic[]
  ) =>
    api.post<{ success: boolean; data: StartGenerationResponse }>('/tests/generate', {
      subject,
      questionCount,
      difficulty,
      topics,
    }),
  list: (page = 1, limit = 20) =>
    api.get<{
      success: boolean;
      data: PaginatedResponse<
        TestPaper & { score?: number; percentage?: number; generationError?: string }
      >;
    }>(`/tests?page=${page}&limit=${limit}`),
  get: (id: string) => api.get<{ success: boolean; data: TestPaper }>(`/tests/${id}`),
  getGenerationStatus: (id: string) =>
    api.get<{ success: boolean; data: TestGenerationStatus }>(
      `/tests/${id}/generation-status`
    ),
  getQueue: () =>
    api.get<{ success: boolean; data: TestGenerationQueueResponse }>('/tests/queue'),
  saveAnswers: (id: string, answers: Record<string, AnswerOption | null>) =>
    api.patch<{ success: boolean; data: { saved: boolean; answeredCount: number } }>(
      `/tests/${id}/answers`,
      { answers }
    ),
  submit: (id: string) =>
    api.post<{ success: boolean; data: { testId: string; score: number; percentage: number } }>(
      `/tests/${id}/submit`
    ),
  getResult: (id: string) =>
    api.get<{ success: boolean; data: TestResult }>(`/tests/${id}/result`),
  downloadPdf: (id: string) =>
    api.get(`/tests/${id}/report/pdf`, { responseType: 'blob' }),
};

export const analyticsApi = {
  overview: () =>
    api.get<{ success: boolean; data: AnalyticsOverview }>('/analytics/overview'),
  topics: () => api.get<{ success: boolean; data: TopicTrend[] }>('/analytics/topics'),
};
