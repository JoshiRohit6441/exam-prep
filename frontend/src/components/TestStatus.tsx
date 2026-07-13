import { Link } from 'react-router-dom';

import { EXAM_SUBJECT_LABELS, ExamSubject } from '@cds-ota/shared';

interface TestListItem {
  id: string;
  config: {
    subject?: ExamSubject;
    questionCount: number;
    difficulty: string;
    topics: string[];
  };
  status: string;
  score?: number;
  percentage?: number;
  createdAt: string;
  generationError?: string;
}

const statusConfig: Record<string, { label: string; className: string }> = {
  generating: { label: 'Generating', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  in_progress: { label: 'Ready', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  submitted: { label: 'Submitted', className: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
  evaluated: { label: 'Completed', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  failed: { label: 'Failed', className: 'bg-red-50 text-red-700 border-red-200' },
};

export const SubjectBadge = ({ subject }: { subject?: ExamSubject }) => {
  const label = EXAM_SUBJECT_LABELS[subject || 'general_studies'];
  const isEnglish = subject === 'english';
  return (
    <span
      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${
        isEnglish
          ? 'bg-violet-100 text-violet-700'
          : 'bg-sky-100 text-sky-700'
      }`}
    >
      {label}
    </span>
  );
};

export const StatusBadge = ({ status }: { status: string }) => {
  const cfg = statusConfig[status] || { label: status, className: 'bg-gray-50 text-gray-600' };
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${cfg.className}`}>
      {status === 'generating' && (
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse mr-1.5" />
      )}
      {cfg.label}
    </span>
  );
};

export const TestActions = ({
  test,
  onDownloadPdf,
}: {
  test: TestListItem;
  onDownloadPdf?: (id: string) => void;
}) => {
  if (test.status === 'generating') {
    return <span className="text-xs text-amber-600 font-medium">Preparing paper...</span>;
  }
  if (test.status === 'failed') {
    return (
      <Link to="/new-test" className="text-sm text-primary-600 hover:underline font-medium">
        Retry
      </Link>
    );
  }
  if (test.status === 'in_progress') {
    return (
      <Link
        to={`/test/${test.id}`}
        className="inline-flex items-center gap-1 text-sm font-semibold text-white bg-primary-600 hover:bg-primary-700 px-3 py-1.5 rounded-lg transition-colors"
      >
        {test.score !== undefined ? 'Continue' : 'Start Test'}
      </Link>
    );
  }
  if (test.status === 'evaluated') {
    return (
      <div className="flex items-center gap-2">
        <Link
          to={`/results/${test.id}`}
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700 px-3 py-1.5 rounded-lg border border-primary-200 hover:bg-primary-50 transition-colors"
        >
          Review Online
        </Link>
        {onDownloadPdf && (
          <button
            onClick={() => onDownloadPdf(test.id)}
            className="text-sm text-gray-500 hover:text-primary-600 font-medium px-2 py-1.5"
          >
            PDF
          </button>
        )}
      </div>
    );
  }
  return null;
};

export type { TestListItem };
