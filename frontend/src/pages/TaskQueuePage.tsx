import { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { SubjectBadge } from '../components/TestStatus';
import { testApi } from '../lib/services';
import type { TestGenerationStatus } from '@cds-ota/shared';
import toast from 'react-hot-toast';

const POLL_ACTIVE_MS = 4000;
const POLL_HIDDEN_MS = 20000;

const phaseLabels: Record<string, string> = {
  queued: 'In Queue',
  ai_generating: 'AI Generation',
  dedup: 'Duplicate Check',
  regenerating: 'Regenerating',
  saving: 'Saving Paper',
  complete: 'Complete',
  failed: 'Failed',
};

export const TaskQueuePage = () => {
  const [searchParams] = useSearchParams();
  const focusId = searchParams.get('focus');
  const [active, setActive] = useState<TestGenerationStatus[]>([]);
  const [failed, setFailed] = useState<TestGenerationStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPolling, setIsPolling] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const prevActiveRef = useRef<Set<string>>(new Set());
  const fetchInFlightRef = useRef(false);
  const isPollingRef = useRef(false);

  const fetchQueue = useCallback(async (silent = false): Promise<boolean> => {
    if (fetchInFlightRef.current) return isPollingRef.current;
    fetchInFlightRef.current = true;

    try {
      const res = await testApi.getQueue();
      const { active: activeItems, failed: failedItems, shouldPoll } = res.data.data;
      setLoadError(null);

      const prevIds = prevActiveRef.current;
      for (const item of activeItems) {
        prevActiveRef.current.add(item.testId);
      }

      for (const id of [...prevIds]) {
        const stillActive = activeItems.some((t) => t.testId === id);
        if (!stillActive) {
          const wasActive = prevIds.has(id);
          prevIds.delete(id);
          if (wasActive) {
            const statusRes = await testApi.getGenerationStatus(id).catch(() => null);
            if (statusRes?.data.data.status === 'in_progress') {
              toast.success('Test paper is ready! You can start anytime.', { duration: 5000 });
            }
          }
        }
      }

      setActive(activeItems);
      setFailed(failedItems);
      isPollingRef.current = shouldPoll;
      setIsPolling(shouldPoll);
      return shouldPoll;
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number; data?: { error?: string } } })
        ?.response?.status;
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      if (status === 429) {
        setLoadError('Refreshing paused briefly. Progress will resume automatically.');
        return true;
      }
      if (!silent) {
        setLoadError(msg || 'Failed to load task queue');
      }
      return isPollingRef.current;
    } finally {
      fetchInFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    fetchQueue(false).finally(() => setLoading(false));
  }, [fetchQueue]);

  useEffect(() => {
    if (!isPolling) return;

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout>;

    const scheduleNext = (delay: number) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(runPoll, delay);
    };

    const runPoll = async () => {
      if (cancelled) return;

      if (document.hidden) {
        scheduleNext(POLL_HIDDEN_MS);
        return;
      }

      const shouldContinue = await fetchQueue(true);
      if (cancelled || !shouldContinue) return;

      scheduleNext(POLL_ACTIVE_MS);
    };

    const onVisibilityChange = () => {
      if (!cancelled && !document.hidden) {
        clearTimeout(timeoutId);
        runPoll();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    scheduleNext(POLL_ACTIVE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isPolling, fetchQueue]);

  return (
    <Layout>
      <div className="max-w-3xl">
        <div className="page-header flex justify-between items-start">
          <div>
            <h1 className="page-title">Task Queue</h1>
            <p className="page-subtitle">
              Track test paper generation progress. Leave anytime — papers save automatically.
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
        ) : active.length === 0 && failed.length === 0 ? (
          <div className="card text-center py-16">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 flex items-center justify-center text-2xl mx-auto mb-4">
              ✓
            </div>
            <h2 className="text-lg font-semibold mb-2">No active tasks</h2>
            <p className="text-gray-500 mb-6 text-sm">
              All test papers are ready. Create a new test or check History for completed ones.
            </p>
            <div className="flex gap-3 justify-center">
              <Link to="/new-test" className="btn-primary">
                Create Test
              </Link>
              <Link to="/history" className="btn-secondary">
                View History
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {loadError && (
              <div className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                {loadError}
              </div>
            )}
            {active.length > 0 && (
              <section>
                <h2 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-3">
                  In Progress ({active.length})
                </h2>
                <div className="space-y-4">
                  {active.map((task) => (
                    <TaskCard key={task.testId} task={task} highlighted={task.testId === focusId} />
                  ))}
                </div>
              </section>
            )}

            {failed.length > 0 && (
              <section>
                <h2 className="text-sm font-bold text-red-500 uppercase tracking-wider mb-3">
                  Failed ({failed.length})
                </h2>
                <div className="space-y-4">
                  {failed.map((task) => (
                    <TaskCard key={task.testId} task={task} failed />
                  ))}
                </div>
              </section>
            )}

            <p className="text-center text-sm text-gray-400 pt-2">
              {isPolling
                ? 'Live updates while generating · '
                : 'No active generation — polling stopped · '}
              Max 2 tests per hour ·{' '}
              <Link to="/history" className="text-primary-600 hover:underline">
                View all tests in History
              </Link>
            </p>
          </div>
        )}
      </div>
    </Layout>
  );
};

const TaskCard = ({
  task,
  highlighted,
  failed,
}: {
  task: TestGenerationStatus;
  highlighted?: boolean;
  failed?: boolean;
}) => {
  const pct = task.percentage ?? 0;
  const phase = task.phase ? phaseLabels[task.phase] || task.phase : 'Processing';

  return (
    <div
      className={`card transition-all ${
        highlighted ? 'ring-2 ring-primary-500 shadow-md' : ''
      } ${failed ? 'border-red-200 bg-red-50/30' : 'border-primary-100'}`}
    >
      <div className="flex justify-between items-start mb-3">
        <div>
          <div className="font-semibold text-gray-800 flex items-center gap-2 flex-wrap">
            {task.config?.subject && <SubjectBadge subject={task.config.subject} />}
            {task.config?.questionCount ?? task.questionCount} Questions ·{' '}
            <span className="capitalize">{task.config?.difficulty ?? 'medium'}</span>
          </div>
          <div className="text-sm text-gray-500 mt-0.5">
            {task.config?.topics?.slice(0, 3).join(', ')}
            {(task.config?.topics?.length ?? 0) > 3 &&
              ` +${(task.config?.topics?.length ?? 0) - 3} more`}
          </div>
          {task.createdAt && (
            <div className="text-xs text-gray-400 mt-1">
              Started {new Date(task.createdAt).toLocaleString()}
            </div>
          )}
        </div>
        <div className="text-right shrink-0">
          {!failed ? (
            <div className="text-2xl font-bold text-primary-600">{pct}%</div>
          ) : (
            <span className="text-xs font-semibold text-red-600 bg-red-100 px-2 py-1 rounded-full">
              Failed
            </span>
          )}
          <div className="text-xs text-gray-400 mt-0.5">{phase}</div>
        </div>
      </div>

      {!failed && (
        <div className="mb-3">
          <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-primary-500 to-primary-600 rounded-full transition-all duration-700 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-gray-400 mt-1.5">
            <span>{task.message}</span>
            {task.generatedCount > 0 && (
              <span>
                {task.generatedCount}/{task.questionCount} questions
              </span>
            )}
          </div>
        </div>
      )}

      {failed && (
        <div className="text-sm text-red-600 mb-3 bg-red-50 rounded-lg p-3 border border-red-100">
          {task.error || task.message}
        </div>
      )}

      {failed && (
        <Link to="/new-test" className="btn-primary text-sm inline-block">
          Try Again
        </Link>
      )}
    </div>
  );
};
