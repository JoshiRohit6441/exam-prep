import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import type { TestResult } from '@cds-ota/shared';
import { Layout } from '../components/Layout';
import { testApi } from '../lib/services';
import toast from 'react-hot-toast';

export const ResultsPage = () => {
  const { id } = useParams<{ id: string }>();
  const [result, setResult] = useState<TestResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedQ, setExpandedQ] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!id) return;
    testApi
      .getResult(id)
      .then((res) => setResult(res.data.data))
      .catch(() => toast.error('Failed to load results'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleDownloadPdf = async () => {
    if (!id) return;
    setDownloading(true);
    try {
      const res = await testApi.downloadPdf(id);
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cds-test-report-${id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('PDF downloaded!');
    } catch {
      toast.error('Failed to download PDF');
    } finally {
      setDownloading(false);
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

  if (!result) {
    return (
      <Layout>
        <p className="text-gray-500">Results not found</p>
      </Layout>
    );
  }

  const chartData = result.topicBreakdown.map((t) => ({
    topic: t.topic,
    accuracy: t.accuracy,
  }));

  return (
    <Layout>
      <div className="max-w-5xl">
        <div className="flex justify-between items-start mb-8">
          <div>
            <h1 className="page-title">Test Review</h1>
            <p className="page-subtitle">
              Full online review with explanations — or download the PDF report
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button onClick={handleDownloadPdf} disabled={downloading} className="btn-secondary">
              {downloading ? 'Generating...' : 'Download PDF'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          <ScoreCard label="Score" value={`${result.score}/${result.maxScore}`} highlight />
          <ScoreCard label="Percentage" value={`${result.percentage}%`} />
          <ScoreCard label="Correct" value={result.correct.toString()} color="green" />
          <ScoreCard label="Wrong" value={result.wrong.toString()} color="red" />
          <ScoreCard label="Unattempted" value={result.unattempted.toString()} color="yellow" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="card">
            <h2 className="text-lg font-semibold mb-4">Topic Performance</h2>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} />
                <Tooltip formatter={(v: number) => `${v}%`} />
                <Bar dataKey="accuracy" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="card space-y-4">
            {result.strengths.length > 0 && (
              <div>
                <h3 className="font-semibold text-green-700 mb-2">Strengths</h3>
                <div className="flex flex-wrap gap-2">
                  {result.strengths.map((s) => (
                    <span key={s} className="bg-green-50 text-green-700 px-3 py-1 rounded-full text-sm">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {result.weaknesses.length > 0 && (
              <div>
                <h3 className="font-semibold text-red-700 mb-2">Areas for Improvement</h3>
                <div className="flex flex-wrap gap-2">
                  {result.weaknesses.map((w) => (
                    <span key={w} className="bg-red-50 text-red-700 px-3 py-1 rounded-full text-sm">
                      {w}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {result.recommendations.length > 0 && (
              <div>
                <h3 className="font-semibold text-primary-700 mb-2">Recommendations</h3>
                <ul className="space-y-2">
                  {result.recommendations.map((r, i) => (
                    <li key={i} className="text-sm text-gray-600 flex gap-2">
                      <span className="text-primary-500">•</span>
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <h2 className="text-lg font-semibold mb-4">Question Review</h2>
          <div className="space-y-2">
            {result.questionResults.map((q, i) => (
              <div key={q.questionId} className="border rounded-lg overflow-hidden">
                <button
                  onClick={() => setExpandedQ(expandedQ === q.questionId ? null : q.questionId)}
                  className={`w-full text-left p-4 flex justify-between items-center ${
                    q.isCorrect
                      ? 'bg-green-50'
                      : q.selectedAnswer
                        ? 'bg-red-50'
                        : 'bg-yellow-50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-medium text-sm">Q{i + 1}</span>
                    <span className="text-sm truncate max-w-md">{q.questionText}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-xs bg-white px-2 py-0.5 rounded">{q.topic}</span>
                    <span className="font-medium">
                      {q.isCorrect ? '✓' : q.selectedAnswer ? '✗' : '—'}
                    </span>
                    <span>{q.marksAwarded.toFixed(2)}</span>
                  </div>
                </button>
                {expandedQ === q.questionId && (
                  <div className="p-4 border-t bg-white text-sm space-y-2">
                    <p className="font-medium">{q.questionText}</p>
                    {q.options.map((o) => (
                      <div
                        key={o.key}
                        className={`p-2 rounded ${
                          o.key === q.correctAnswer
                            ? 'bg-green-100 font-medium'
                            : o.key === q.selectedAnswer
                              ? 'bg-red-100'
                              : ''
                        }`}
                      >
                        {o.key}. {o.text}
                        {o.key === q.correctAnswer && ' ✓'}
                        {o.key === q.selectedAnswer && o.key !== q.correctAnswer && ' (Your answer)'}
                      </div>
                    ))}
                    <p className="text-gray-600 mt-2">
                      <strong>Explanation:</strong> {q.explanation}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
};

const ScoreCard = ({
  label,
  value,
  highlight,
  color,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  color?: string;
}) => {
  const colorClass = highlight
    ? 'text-primary-600'
    : color === 'green'
      ? 'text-green-600'
      : color === 'red'
        ? 'text-red-600'
        : color === 'yellow'
          ? 'text-yellow-600'
          : 'text-gray-900';

  return (
    <div className="card text-center">
      <div className={`text-xl font-bold ${colorClass}`}>{value}</div>
      <div className="text-xs text-gray-500 mt-1">{label}</div>
    </div>
  );
};
