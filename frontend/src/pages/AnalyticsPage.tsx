import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts';
import type { AnalyticsOverview, TopicTrend } from '@cds-ota/shared';
import { Layout } from '../components/Layout';
import { analyticsApi } from '../lib/services';
import toast from 'react-hot-toast';

export const AnalyticsPage = () => {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [trends, setTrends] = useState<TopicTrend[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([analyticsApi.overview(), analyticsApi.topics()])
      .then(([overviewRes, trendsRes]) => {
        setOverview(overviewRes.data.data);
        setTrends(trendsRes.data.data);
      })
      .catch(() => toast.error('Failed to load analytics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Layout>
        <div className="flex justify-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600" />
        </div>
      </Layout>
    );
  }

  const hasData = overview && overview.totalTests > 0;

  return (
    <Layout>
      <div className="max-w-5xl">
        <h1 className="text-2xl font-bold text-navy-900 mb-2">Analytics</h1>
        <p className="text-gray-500 mb-8">Track your performance across all practice tests</p>

        {!hasData ? (
          <div className="card text-center py-16">
            <p className="text-gray-500">Complete at least one test to see analytics.</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <StatCard label="Total Tests" value={overview!.totalTests} />
              <StatCard label="Avg Score" value={overview!.averageScore.toFixed(1)} />
              <StatCard label="Avg Accuracy" value={`${overview!.averageAccuracy}%`} />
              <StatCard label="Best Score" value={overview!.bestScore.toFixed(1)} />
            </div>

            {trends.length > 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                <div className="card">
                  <h2 className="text-lg font-semibold mb-4">Topic Accuracy</h2>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={trends}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} />
                      <Tooltip formatter={(v: number) => `${v}%`} />
                      <Bar dataKey="averageAccuracy" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="card">
                  <h2 className="text-lg font-semibold mb-4">Tests per Topic</h2>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={trends}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
                      <YAxis />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="testsAttempted"
                        stroke="#2563eb"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {trends.length > 0 && (
              <div className="card">
                <h2 className="text-lg font-semibold mb-4">Topic Trends</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {trends.map((t) => (
                    <div key={t.topic} className="p-4 border rounded-lg">
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-medium">{t.topic}</span>
                        <TrendBadge trend={t.trend} />
                      </div>
                      <div className="text-2xl font-bold text-primary-600">
                        {t.averageAccuracy}%
                      </div>
                      <div className="text-xs text-gray-500">
                        {t.testsAttempted} test{t.testsAttempted !== 1 ? 's' : ''} attempted
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
};

const StatCard = ({ label, value }: { label: string; value: string | number }) => (
  <div className="card text-center">
    <div className="text-2xl font-bold text-primary-600">{value}</div>
    <div className="text-sm text-gray-500 mt-1">{label}</div>
  </div>
);

const TrendBadge = ({ trend }: { trend: string }) => {
  const styles: Record<string, string> = {
    improving: 'bg-green-50 text-green-700',
    declining: 'bg-red-50 text-red-700',
    stable: 'bg-gray-50 text-gray-600',
  };
  const icons: Record<string, string> = {
    improving: '↑',
    declining: '↓',
    stable: '→',
  };
  return (
    <span className={`text-xs px-2 py-1 rounded-full ${styles[trend]}`}>
      {icons[trend]} {trend}
    </span>
  );
};
