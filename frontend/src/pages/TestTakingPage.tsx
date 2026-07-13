import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import type { TestPaper, AnswerOption } from '@cds-ota/shared';
import { testApi } from '../lib/services';
import toast from 'react-hot-toast';

export const TestTakingPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [test, setTest] = useState<TestPaper | null>(null);
  const [genMessage, setGenMessage] = useState('Preparing your test paper...');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, AnswerOption | null>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadTest = useCallback(async () => {
    if (!id) return;
    try {
      const res = await testApi.get(id);
      const data = res.data.data;
      if (data.status === 'generating') {
        const statusRes = await testApi.getGenerationStatus(id);
        setGenMessage(statusRes.data.data.message);
        return false;
      }
      setTest(data);
      setAnswers(data.answers || {});
      return true;
    } catch {
      toast.error('Failed to load test');
      return true;
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;

    const init = async () => {
      const ready = await loadTest();
      setLoading(false);
      if (!ready) {
        pollRef.current = setInterval(async () => {
          const statusRes = await testApi.getGenerationStatus(id);
          const { status, message } = statusRes.data.data;
          setGenMessage(message);
          if (status === 'in_progress') {
            if (pollRef.current) clearInterval(pollRef.current);
            toast.success('Test is ready!');
            setLoading(true);
            await loadTest();
            setLoading(false);
          } else if (status === 'failed') {
            if (pollRef.current) clearInterval(pollRef.current);
            toast.error(statusRes.data.data.error || 'Generation failed');
            navigate('/history');
          }
        }, 3000);
      }
    };

    init();
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [id, loadTest, navigate]);

  const saveAnswers = useCallback(
    async (newAnswers: Record<string, AnswerOption | null>) => {
      if (!id) return;
      try {
        await testApi.saveAnswers(id, newAnswers);
      } catch {
        // silent fail for auto-save
      }
    },
    [id]
  );

  const selectAnswer = (questionId: string, option: AnswerOption) => {
    const newAnswers = { ...answers, [questionId]: option };
    setAnswers(newAnswers);
    saveAnswers(newAnswers);
  };

  const handleSubmit = async () => {
    if (!id) return;
    setSubmitting(true);
    try {
      await testApi.saveAnswers(id, answers);
      const res = await testApi.submit(id);
      toast.success(`Test submitted! Score: ${res.data.data.score}`);
      navigate(`/results/${id}`);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg || 'Failed to submit test');
    } finally {
      setSubmitting(false);
      setShowConfirm(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600" />
      </div>
    );
  }

  if (!test) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="card max-w-md text-center">
          <div className="w-12 h-12 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-4" />
          <h2 className="text-lg font-semibold mb-2">Generating Test Paper</h2>
          <p className="text-gray-500 text-sm mb-6">{genMessage}</p>
          <p className="text-xs text-gray-400 mb-4">
            This may take a few minutes for large tests. You can leave and return from History.
          </p>
          <Link to="/history" className="btn-secondary inline-block">
            Go to History
          </Link>
        </div>
      </div>
    );
  }

  const question = test.questions[currentIndex];
  const answeredCount = Object.values(answers).filter((a) => a !== null).length;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b px-6 py-4 flex justify-between items-center sticky top-0 z-10 shadow-sm">
        <div>
          <h1 className="font-bold text-navy-900">CDS Practice Test</h1>
          <p className="text-sm text-gray-500">
            {answeredCount}/{test.questions.length} answered · Take your time, no rush
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/history" className="text-sm text-gray-500 hover:text-primary-600">
            Save & Exit
          </Link>
          <button onClick={() => setShowConfirm(true)} className="btn-primary">
            Submit Test
          </button>
        </div>
      </header>

      <div className="flex max-w-6xl mx-auto">
        <aside className="w-56 p-4 border-r bg-white min-h-[calc(100vh-65px)] sticky top-[65px] hidden md:block">
          <div className="grid grid-cols-5 gap-2">
            {test.questions.map((q, i) => (
              <button
                key={q.id}
                onClick={() => setCurrentIndex(i)}
                className={`w-9 h-9 rounded-lg text-xs font-semibold transition-all ${
                  i === currentIndex
                    ? 'bg-primary-600 text-white shadow-md'
                    : answers[q.id]
                      ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </aside>

        <main className="flex-1 p-6 md:p-8">
          <div className="card max-w-3xl">
            <div className="flex justify-between items-start mb-4">
              <span className="text-sm font-medium text-gray-500">
                Question {currentIndex + 1} of {test.questions.length}
              </span>
              <span className="text-xs bg-primary-50 text-primary-700 px-3 py-1 rounded-full font-medium">
                {question.topic}
              </span>
            </div>

            <h2 className="text-lg font-medium mb-6 leading-relaxed text-gray-800">
              {question.text}
            </h2>

            <div className="space-y-3">
              {question.options.map((opt) => (
                <button
                  key={opt.key}
                  onClick={() => selectAnswer(question.id, opt.key)}
                  className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                    answers[question.id] === opt.key
                      ? 'border-primary-500 bg-primary-50 shadow-sm'
                      : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <span className="font-bold mr-3 text-primary-600">{opt.key}.</span>
                  {opt.text}
                </button>
              ))}
            </div>

            <div className="flex justify-between mt-8">
              <button
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                disabled={currentIndex === 0}
                className="btn-secondary"
              >
                ← Previous
              </button>
              <button
                onClick={() => setCurrentIndex((i) => Math.min(test.questions.length - 1, i + 1))}
                disabled={currentIndex === test.questions.length - 1}
                className="btn-primary"
              >
                Next →
              </button>
            </div>
          </div>
        </main>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="card max-w-md w-full">
            <h3 className="text-lg font-bold mb-2">Submit Test?</h3>
            <p className="text-gray-500 mb-4">
              Answered {answeredCount} of {test.questions.length}.
              {answeredCount < test.questions.length &&
                ` ${test.questions.length - answeredCount} unattempted.`}
            </p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowConfirm(false)} className="btn-secondary">
                Cancel
              </button>
              <button onClick={handleSubmit} disabled={submitting} className="btn-primary">
                {submitting ? 'Submitting...' : 'Confirm Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
