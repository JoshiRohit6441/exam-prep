/**
 * End-to-end smoke test for CDS OTA Practice Platform API.
 * Run: npm run smoke-test -w backend
 * Requires: Backend running on localhost:5000 with valid LLM API key in .env
 */

const API_URL = process.env.API_URL || 'http://localhost:5000/api';

interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  token?: string
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  return res.json() as Promise<ApiResponse<T>>;
}

async function smokeTest() {
  const testEmail = `smoke-${Date.now()}@test.com`;
  let token = '';
  let testId = '';

  console.log('1. Health check...');
  const health = await request('GET', '/health');
  if (!health.success) throw new Error('Health check failed');
  console.log('   ✓ Healthy');

  console.log('2. Register user...');
  const register = await request<{ token: string }>('POST', '/auth/register', {
    name: 'Smoke Test User',
    email: testEmail,
    password: 'testpass123',
  });
  if (!register.success || !register.data) throw new Error('Registration failed');
  token = (register.data as { token: string }).token;
  console.log('   ✓ Registered');

  console.log('3. Login...');
  const login = await request<{ token: string }>('POST', '/auth/login', {
    email: testEmail,
    password: 'testpass123',
  });
  if (!login.success) throw new Error('Login failed');
  console.log('   ✓ Logged in');

  console.log('4. Get profile...');
  const profile = await request('GET', '/auth/me', undefined, token);
  if (!profile.success) throw new Error('Profile fetch failed');
  console.log('   ✓ Profile retrieved');

  console.log('5. Generate test (5 questions)...');
  const test = await request<{ id: string }>('POST', '/tests/generate', {
    questionCount: 5,
    difficulty: 'easy',
    topics: ['History', 'Polity'],
  }, token);
  if (!test.success || !test.data) throw new Error(`Test generation failed: ${test.error}`);
  testId = (test.data as { id: string }).id;
  console.log(`   ✓ Test generated: ${testId}`);

  console.log('6. Save answers...');
  const testData = test.data as { questions: Array<{ id: string; options: Array<{ key: string }> }> };
  const answers: Record<string, string> = {};
  testData.questions.forEach((q, i) => {
    answers[q.id] = q.options[i % 4].key;
  });
  const save = await request('PATCH', `/tests/${testId}/answers`, { answers }, token);
  if (!save.success) throw new Error('Save answers failed');
  console.log('   ✓ Answers saved');

  console.log('7. Submit test...');
  const submit = await request('POST', `/tests/${testId}/submit`, undefined, token);
  if (!submit.success) throw new Error('Submit failed');
  console.log('   ✓ Test submitted');

  console.log('8. Get result...');
  const result = await request('GET', `/tests/${testId}/result`, undefined, token);
  if (!result.success) throw new Error('Result fetch failed');
  console.log('   ✓ Result retrieved');

  console.log('9. Analytics overview...');
  const analytics = await request('GET', '/analytics/overview', undefined, token);
  if (!analytics.success) throw new Error('Analytics failed');
  console.log('   ✓ Analytics retrieved');

  console.log('10. Test history...');
  const history = await request('GET', '/tests?page=1&limit=10', undefined, token);
  if (!history.success) throw new Error('History failed');
  console.log('   ✓ History retrieved');

  console.log('\n✅ All smoke tests passed!');
}

smokeTest().catch((err) => {
  console.error('\n❌ Smoke test failed:', err.message);
  process.exit(1);
});
