import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Layout } from '../components/Layout';
import { StatusBadge, SubjectBadge, TestActions, TestListItem } from '../components/TestStatus';
import { analyticsApi, testApi } from '../lib/services';
import type { AnalyticsOverview, TopicTrend } from '@cds-ota/shared';
import toast from 'react-hot-toast';

const PIE_COLORS = ['#2563eb', '#7c3aed', '#059669', '#d97706', '#dc2626', '#0891b2'];

export const DashboardPage = () => {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [topics, setTopics] = useState<TopicTrend[]>([]);
  const [tests, setTests] = useState<TestListItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [overviewRes, topicsRes, testsRes] = await Promise.all([
        analyticsApi.overview(),
        analyticsApi.topics(),
        testApi.list(1, 20),
      ]);
      setOverview(overviewRes.data.data);
      setTopics(topicsRes.data.data);
      setTests(testsRes.data.data.items as unknown as TestListItem[]);
    } catch {
      setOverview(null);
    }
  }, []);

  useEffect(() => {
    fetchData().finally(() => setLoading(false));
  }, [fetchData]);

  useEffect(() => {
    const hasGenerating = tests.some((t) => t.status === 'generating');
    if (!hasGenerating) return;

    const interval = setInterval(async () => {
      const prevGenerating = tests.filter((t) => t.status === 'generating').map((t) => t.id);
      await fetchData();
      const testsRes = await testApi.list(1, 20);
      const updated = testsRes.data.data.items as unknown as TestListItem[];
      for (const id of prevGenerating) {
        const t = updated.find((x) => x.id === id);
        if (t?.status === 'in_progress') {
          toast.success(`Your ${t.config.questionCount}-question test is ready!`, { duration: 5000 });
        }
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [tests, fetchData]);

  const handleDownloadPdf = async (testId: string) => {
    try {
      const res = await testApi.downloadPdf(testId);
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cds-test-report-${testId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to download PDF');
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex justify-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600" />
        </div>
      </Layout>
    );
  }

  const hasTests = overview && overview.totalTests > 0;
  const generatingTests = tests.filter((t) => t.status === 'generating');
  const readyTests = tests.filter((t) => t.status === 'in_progress');
  const scoreTrend = [...(overview?.recentTests || [])]
    .reverse()
    .map((t, i) => ({
      name: `Test ${i + 1}`,
      score: t.score,
      accuracy: t.percentage,
    }));

  const topicChartData = topics.map((t) => ({
    topic: t.topic.length > 10 ? t.topic.slice(0, 8) + '…' : t.topic,
    fullTopic: t.topic,
    accuracy: t.averageAccuracy,
  }));

  const accuracyDistribution = topics.map((t) => ({
    name: t.topic,
    value: t.averageAccuracy,
  }));

  return (
    <Layout>
      <div className="gradient-hero mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Welcome back!</h1>
          <p className="text-primary-100 mt-2 max-w-lg">
            Track your CDS OTA GS & English progress, take AI-generated tests, and improve
            topic by topic.
          </p>
        </div>
        <Link
          to="/new-test"
          className="inline-flex items-center justify-center bg-white text-primary-700 font-bold px-6 py-3 rounded-xl hover:bg-primary-50 transition-colors shadow-lg shrink-0"
        >
          + Create New Test
        </Link>
      </div>

      {!hasTests && generatingTests.length === 0 ? (
        <div className="card text-center py-20">
          <div className="w-16 h-16 rounded-2xl bg-primary-50 flex items-center justify-center text-3xl mx-auto mb-4">
            📝
          </div>
          <h2 className="text-xl font-semibold mb-2">Start your preparation</h2>
          <p className="text-gray-500 mb-6 max-w-md mx-auto">
            Generate your first AI-powered practice test. Large papers run in the background — take
            them whenever you are ready.
          </p>
          <Link to="/new-test" className="btn-primary inline-block">
            Create First Test
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <StatCard
              label="Total Tests"
              value={overview?.totalTests.toString() || '0'}
              icon="📋"
              color="blue"
            />
            <StatCard
              label="Average Score"
              value={overview?.averageScore.toFixed(1) || '0'}
              icon="🎯"
              color="purple"
            />
            <StatCard
              label="Avg Accuracy"
              value={`${overview?.averageAccuracy || 0}%`}
              icon="📈"
              color="green"
            />
            <StatCard
              label="Best Score"
              value={overview?.bestScore.toFixed(1) || '0'}
              icon="🏆"
              color="amber"
            />
          </div>

          {generatingTests.length > 0 && (
            <div className="card mb-8 border-amber-200 bg-amber-50/50">
              <h2 className="text-lg font-semibold text-amber-900 mb-4 flex items-center gap-2">
                <span className="animate-spin inline-block w-4 h-4 border-2 border-amber-600 border-t-transparent rounded-full" />
                Tests Being Generated
              </h2>
              <p className="text-sm text-amber-700 mb-4">
                You can leave this page — papers are prepared in the background. We will notify you
                when they are ready.
              </p>
              <div className="space-y-3">
                {generatingTests.map((test) => (
                  <div
                    key={test.id}
                    className="flex justify-between items-center bg-white rounded-xl p-4 border border-amber-100"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <SubjectBadge subject={test.config.subject} />
                      </div>
                      <div className="font-medium text-gray-800">
                        {test.config.questionCount} Questions · {test.config.difficulty}
                      </div>
                      <div className="text-sm text-gray-500 mt-0.5">
                        {test.config.topics.slice(0, 3).join(', ')}
                        {test.config.topics.length > 3 && ` +${test.config.topics.length - 3}`}
                      </div>
                    </div>
                    <StatusBadge status="generating" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {readyTests.length > 0 && (
            <div className="card mb-8 border-blue-200 bg-blue-50/30">
              <h2 className="text-lg font-semibold text-blue-900 mb-4">Ready to Take</h2>
              <p className="text-sm text-blue-700 mb-4">
                These tests are ready — start whenever you want, no time limit.
              </p>
              <div className="space-y-3">
                {readyTests.map((test) => (
                  <div
                    key={test.id}
                    className="flex justify-between items-center bg-white rounded-xl p-4 border border-blue-100"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <SubjectBadge subject={test.config.subject} />
                      </div>
                      <div className="font-medium">
                        {test.config.questionCount} Qs · {test.config.topics.join(', ')}
                      </div>
                      <div className="text-sm text-gray-500">
                        Created {new Date(test.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <TestActions test={test} />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            {scoreTrend.length > 1 && (
              <div className="card">
                <h2 className="text-lg font-semibold mb-1">Score Trend</h2>
                <p className="text-sm text-gray-500 mb-4">Your recent test performance</p>
                <ResponsiveContainer width="100%" height={240}>
                  <AreaChart data={scoreTrend}>
                    <defs>
                      <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke="#2563eb"
                      fill="url(#scoreGrad)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}

            {topicChartData.length > 0 && (
              <div className="card">
                <h2 className="text-lg font-semibold mb-1">Topic Accuracy</h2>
                <p className="text-sm text-gray-500 mb-4">Performance across subjects</p>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={topicChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="topic" tick={{ fontSize: 10 }} />
                    <YAxis domain={[0, 100]} />
                    <Tooltip
                      formatter={(v: number) => [`${v}%`, 'Accuracy']}
                      labelFormatter={(_, payload) =>
                        payload?.[0]?.payload?.fullTopic || ''
                      }
                    />
                    <Bar dataKey="accuracy" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {accuracyDistribution.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
              <div className="card lg:col-span-1">
                <h2 className="text-lg font-semibold mb-4">Topic Split</h2>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={accuracyDistribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {accuracyDistribution.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => `${v}%`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="card lg:col-span-2">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-semibold">Recent Completed Tests</h2>
                  <Link to="/history" className="text-primary-600 text-sm font-medium hover:underline">
                    View All →
                  </Link>
                </div>
                <div className="space-y-2">
                  {tests
                    .filter((t) => t.status === 'evaluated')
                    .slice(0, 5)
                    .map((test) => (
                      <div
                        key={test.id}
                        className="flex justify-between items-center p-3 rounded-xl hover:bg-gray-50 transition-colors"
                      >
                        <div>
                          <div className="font-medium text-sm">
                            {test.config.topics.slice(0, 2).join(', ')}
                            {test.config.topics.length > 2 && '…'}
                          </div>
                          <div className="text-xs text-gray-500">
                            {new Date(test.createdAt).toLocaleDateString()} ·{' '}
                            {test.config.questionCount} questions
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-primary-600">
                            {test.score} ({test.percentage}%)
                          </span>
                          <TestActions test={test} onDownloadPdf={handleDownloadPdf} />
                        </div>
                      </div>
                    ))}
                  {tests.filter((t) => t.status === 'evaluated').length === 0 && (
                    <p className="text-gray-500 text-sm py-4 text-center">No completed tests yet</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </Layout>
  );
};

const StatCard = ({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string;
  icon: string;
  color: 'blue' | 'purple' | 'green' | 'amber';
}) => {
  const bg: Record<string, string> = {
    blue: 'from-blue-50 to-blue-100/50 border-blue-100',
    purple: 'from-purple-50 to-purple-100/50 border-purple-100',
    green: 'from-emerald-50 to-emerald-100/50 border-emerald-100',
    amber: 'from-amber-50 to-amber-100/50 border-amber-100',
  };
  const text: Record<string, string> = {
    blue: 'text-blue-600',
    purple: 'text-purple-600',
    green: 'text-emerald-600',
    amber: 'text-amber-600',
  };

  return (
    <div className={`stat-card bg-gradient-to-br ${bg[color]}`}>
      <div className="flex items-start justify-between">
        <div>
          <div className={`text-3xl font-bold ${text[color]}`}>{value}</div>
          <div className="text-sm text-gray-600 mt-1 font-medium">{label}</div>
        </div>
        <span className="text-2xl opacity-60">{icon}</span>
      </div>
    </div>
  );
};
