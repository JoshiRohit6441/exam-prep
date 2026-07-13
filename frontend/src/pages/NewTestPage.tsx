import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  EXAM_SUBJECTS,
  EXAM_SUBJECT_LABELS,
  getTopicsForSubject,
  DIFFICULTY_LEVELS,
} from '@cds-ota/shared';
import type { ExamSubject, TestTopic, DifficultyLevel } from '@cds-ota/shared';
import { Layout } from '../components/Layout';
import { testApi } from '../lib/services';
import toast from 'react-hot-toast';

const topicIcons: Record<string, string> = {
  History: '🏛️',
  Polity: '⚖️',
  Geography: '🌍',
  Economy: '💹',
  Science: '🔬',
  'Current Affairs': '📰',
  Vocabulary: '📖',
  Grammar: '✏️',
  Comprehension: '📄',
  'Idioms & Phrases': '💬',
  'Sentence Improvement': '✍️',
  'Spotting Errors': '🔍',
  'Fill in the Blanks': '📝',
  'Cloze Test': '📋',
  'Para Jumbles': '🔀',
  'Word Usage': '🗣️',
};

export const NewTestPage = () => {
  const navigate = useNavigate();
  const [subject, setSubject] = useState<ExamSubject>('general_studies');
  const [questionCount, setQuestionCount] = useState(20);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('medium');
  const [topics, setTopics] = useState<TestTopic[]>([...getTopicsForSubject('general_studies')]);

  const handleSubjectChange = (next: ExamSubject) => {
    setSubject(next);
    setTopics([...getTopicsForSubject(next)]);
  };

  const toggleTopic = (topic: TestTopic) => {
    setTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  };

  const handleGenerate = async () => {
    if (topics.length === 0) {
      toast.error('Select at least one topic');
      return;
    }

    try {
      const res = await testApi.generate(subject, questionCount, difficulty, topics);
      const testId = res.data.data.id;
      toast.success('Test queued! Track progress in Task Queue.', { duration: 4000 });
      navigate(`/task-queue?focus=${testId}`);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg || 'Failed to queue test generation.');
    }
  };

  const availableTopics = getTopicsForSubject(subject);

  return (
    <Layout>
      <div className="max-w-3xl">
        <div className="page-header">
          <h1 className="page-title">Create New Test</h1>
          <p className="page-subtitle">
            Choose GS or English — generation runs in the Task Queue with live progress
          </p>
        </div>

        <div className="card space-y-8">
          <div className="bg-primary-50 border border-primary-100 rounded-xl p-4 text-sm text-primary-800">
            <strong>How it works:</strong> Click Generate and you will be taken to the{' '}
            <Link to="/task-queue" className="font-semibold underline">
              Task Queue
            </Link>{' '}
            to watch progress. You can generate up to <strong>2 tests per hour</strong>.
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">Subject</label>
            <div className="grid grid-cols-2 gap-3">
              {EXAM_SUBJECTS.map((s) => (
                <button
                  key={s}
                  onClick={() => handleSubjectChange(s)}
                  className={`px-4 py-4 rounded-xl text-sm font-semibold transition-all border-2 ${
                    subject === s
                      ? 'border-primary-500 bg-primary-50 text-primary-800 shadow-sm'
                      : 'border-gray-100 bg-white text-gray-600 hover:border-gray-200'
                  }`}
                >
                  <div className="text-lg mb-1">{s === 'english' ? '📚' : '🎯'}</div>
                  {EXAM_SUBJECT_LABELS[s]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Number of Questions:{' '}
              <span className="text-primary-600 text-lg">{questionCount}</span>
            </label>
            <input
              type="range"
              min={1}
              max={100}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              className="w-full accent-primary-600 h-2"
            />
            <div className="flex justify-between text-xs text-gray-400 mt-2">
              <span>1</span>
              <span>25</span>
              <span>50</span>
              <span>75</span>
              <span>100</span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">Difficulty</label>
            <div className="flex gap-3">
              {DIFFICULTY_LEVELS.map((level) => (
                <button
                  key={level}
                  onClick={() => setDifficulty(level)}
                  className={`flex-1 px-4 py-3 rounded-xl text-sm font-semibold capitalize transition-all ${
                    difficulty === level
                      ? 'bg-primary-600 text-white shadow-md'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Topics ({EXAM_SUBJECT_LABELS[subject]})
            </label>
            <div className="grid grid-cols-2 gap-3">
              {availableTopics.map((topic) => (
                <label
                  key={topic}
                  className={`flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    topics.includes(topic)
                      ? 'border-primary-500 bg-primary-50 shadow-sm'
                      : 'border-gray-100 hover:border-gray-200 bg-white'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={topics.includes(topic)}
                    onChange={() => toggleTopic(topic)}
                    className="accent-primary-600 w-4 h-4"
                  />
                  <span className="text-lg">{topicIcons[topic] || '📌'}</span>
                  <span className="text-sm font-medium">{topic}</span>
                </label>
              ))}
            </div>
          </div>

          <button
            onClick={handleGenerate}
            disabled={topics.length === 0}
            className="btn-primary w-full py-4 text-base"
          >
            Queue {questionCount} {EXAM_SUBJECT_LABELS[subject]} Questions
          </button>

          <p className="text-center text-sm text-gray-500">
            <Link to="/task-queue" className="text-primary-600 hover:underline font-medium">
              View Task Queue
            </Link>{' '}
            ·{' '}
            <Link to="/history" className="text-primary-600 hover:underline font-medium">
              Test History
            </Link>
          </p>
        </div>
      </div>
    </Layout>
  );
};
