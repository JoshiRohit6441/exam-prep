import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { StatusBadge, SubjectBadge, TestActions, TestListItem } from '../components/TestStatus';
import { testApi } from '../lib/services';
import toast from 'react-hot-toast';

export const HistoryPage = () => {
  const [tests, setTests] = useState<TestListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchTests = useCallback(async () => {
    try {
      const res = await testApi.list(page);
      setTests(res.data.data.items as unknown as TestListItem[]);
      setTotalPages(res.data.data.totalPages);
    } catch {
      toast.error('Failed to load history');
    }
  }, [page]);

  useEffect(() => {
    setLoading(true);
    fetchTests().finally(() => setLoading(false));
  }, [fetchTests]);

  useEffect(() => {
    const hasGenerating = tests.some((t) => t.status === 'generating');
    if (!hasGenerating) return;
    const interval = setInterval(fetchTests, 5000);
    return () => clearInterval(interval);
  }, [tests, fetchTests]);

  const handleDownload = async (testId: string) => {
    try {
      const res = await testApi.downloadPdf(testId);
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cds-test-report-${testId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('PDF downloaded!');
    } catch {
      toast.error('PDF not available');
    }
  };

  const grouped = {
    generating: tests.filter((t) => t.status === 'generating'),
    ready: tests.filter((t) => t.status === 'in_progress'),
    completed: tests.filter((t) => t.status === 'evaluated'),
    failed: tests.filter((t) => t.status === 'failed'),
  };

  return (
    <Layout>
      <div className="max-w-5xl">
        <div className="page-header flex justify-between items-start">
          <div>
            <h1 className="page-title">Test History</h1>
            <p className="page-subtitle">
              All your tests — generating, ready to take, and completed with online review
            </p>
          </div>
          <Link to="/new-test" className="btn-primary shrink-0">
            + New Test
          </Link>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600" />
          </div>
        ) : tests.length === 0 ? (
          <div className="card text-center py-20">
            <p className="text-gray-500 mb-4">No tests yet</p>
            <Link to="/new-test" className="btn-primary inline-block">
              Create Your First Test
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {grouped.generating.length > 0 && (
              <TestSection title="Generating" count={grouped.generating.length} accent="amber">
                {grouped.generating.map((test) => (
                  <TestCard key={test.id} test={test} onDownloadPdf={handleDownload} />
                ))}
              </TestSection>
            )}

            {grouped.ready.length > 0 && (
              <TestSection title="Ready to Take" count={grouped.ready.length} accent="blue">
                {grouped.ready.map((test) => (
                  <TestCard key={test.id} test={test} onDownloadPdf={handleDownload} />
                ))}
              </TestSection>
            )}

            {grouped.completed.length > 0 && (
              <TestSection title="Completed" count={grouped.completed.length} accent="green">
                {grouped.completed.map((test) => (
                  <TestCard key={test.id} test={test} onDownloadPdf={handleDownload} />
                ))}
              </TestSection>
            )}

            {grouped.failed.length > 0 && (
              <TestSection title="Failed" count={grouped.failed.length} accent="red">
                {grouped.failed.map((test) => (
                  <TestCard key={test.id} test={test} onDownloadPdf={handleDownload} />
                ))}
              </TestSection>
            )}

            {totalPages > 1 && (
              <div className="flex justify-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="btn-secondary"
                >
                  Previous
                </button>
                <span className="px-4 py-2 text-sm text-gray-500">
                  Page {page} of {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="btn-secondary"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
};

const TestSection = ({
  title,
  count,
  accent,
  children,
}: {
  title: string;
  count: number;
  accent: 'amber' | 'blue' | 'green' | 'red';
  children: React.ReactNode;
}) => {
  const border: Record<string, string> = {
    amber: 'border-amber-200',
    blue: 'border-blue-200',
    green: 'border-emerald-200',
    red: 'border-red-200',
  };
  return (
    <div>
      <h2 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-3">
        {title} ({count})
      </h2>
      <div className={`space-y-3 border-l-2 ${border[accent]} pl-4`}>{children}</div>
    </div>
  );
};

const TestCard = ({
  test,
  onDownloadPdf,
}: {
  test: TestListItem;
  onDownloadPdf: (id: string) => void;
}) => (
  <div className="card-hover flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div className="min-w-0">
      <div className="flex items-center gap-2 mb-1">
        <StatusBadge status={test.status} />
        <SubjectBadge subject={test.config.subject} />
        <span className="text-xs text-gray-400">
          {new Date(test.createdAt).toLocaleString()}
        </span>
      </div>
      <div className="font-semibold text-gray-800">
        {test.config.questionCount} Questions · {test.config.difficulty}
      </div>
      <div className="text-sm text-gray-500 mt-0.5 truncate">
        {test.config.topics.join(', ')}
      </div>
      {test.status === 'evaluated' && test.score !== undefined && (
        <div className="text-lg font-bold text-primary-600 mt-2">
          Score: {test.score} / {test.config.questionCount} ({test.percentage}%)
        </div>
      )}
      {test.status === 'failed' && test.generationError && (
        <div className="text-sm text-red-600 mt-1">{test.generationError}</div>
      )}
    </div>
    <div className="shrink-0">
      <TestActions test={test} onDownloadPdf={onDownloadPdf} />
    </div>
  </div>
);
