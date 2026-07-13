import puppeteer, { LaunchOptions } from 'puppeteer';
import { ITestResult } from '../../models/TestResult';
import { Test } from '../../models/Test';
import { User } from '../../models/User';
import { getRedisClient } from '../../config/redis';
import { config } from '../../config';
import { EXAM_SUBJECT_LABELS, ExamSubject } from '@cds-ota/shared';
import { NotFoundError } from '../../utils/AppError';
import { logger } from '../../utils/logger';

const buildReportHTML = (
  userName: string,
  testDate: string,
  result: ITestResult,
  topics: string[],
  subject: ExamSubject = 'general_studies'
): string => {
  const questionRows = result.questionResults
    .map(
      (q, i) => `
    <tr class="${q.isCorrect ? 'correct' : q.selectedAnswer ? 'wrong' : 'unattempted'}">
      <td>${i + 1}</td>
      <td>${q.topic}</td>
      <td>${escapeHtml(q.questionText)}</td>
      <td>${q.options.map((o) => `${o.key}. ${escapeHtml(o.text)}`).join('<br>')}</td>
      <td>${q.selectedAnswer || '—'}</td>
      <td>${q.correctAnswer}</td>
      <td>${q.marksAwarded.toFixed(2)}</td>
      <td>${escapeHtml(q.explanation)}</td>
    </tr>`
    )
    .join('');

  const topicRows = result.topicBreakdown
    .map(
      (t) => `
    <tr>
      <td>${t.topic}</td>
      <td>${t.total}</td>
      <td>${t.correct}</td>
      <td>${t.wrong}</td>
      <td>${t.unattempted}</td>
      <td>${t.accuracy}%</td>
    </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #1a1a2e; padding: 30px; }
    .header { text-align: center; border-bottom: 3px solid #16213e; padding-bottom: 20px; margin-bottom: 25px; }
    .header h1 { font-size: 22px; color: #16213e; margin-bottom: 5px; }
    .header h2 { font-size: 14px; color: #0f3460; font-weight: normal; }
    .meta { display: flex; justify-content: space-between; margin-bottom: 20px; background: #f0f4f8; padding: 15px; border-radius: 8px; }
    .meta-item { text-align: center; }
    .meta-item .label { font-size: 10px; color: #666; text-transform: uppercase; }
    .meta-item .value { font-size: 18px; font-weight: bold; color: #16213e; }
    .section { margin-bottom: 25px; }
    .section h3 { font-size: 14px; color: #0f3460; border-bottom: 1px solid #ddd; padding-bottom: 5px; margin-bottom: 10px; }
    table { width: 100%; border-collapse: collapse; font-size: 10px; }
    th { background: #16213e; color: white; padding: 8px 5px; text-align: left; }
    td { padding: 6px 5px; border-bottom: 1px solid #eee; vertical-align: top; }
    tr.correct td { background: #e8f5e9; }
    tr.wrong td { background: #ffebee; }
    tr.unattempted td { background: #fff8e1; }
    .strengths { color: #2e7d32; }
    .weaknesses { color: #c62828; }
    .recommendations li { margin-bottom: 5px; }
    .footer { text-align: center; margin-top: 30px; font-size: 9px; color: #999; border-top: 1px solid #ddd; padding-top: 10px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>CDS OTA ${EXAM_SUBJECT_LABELS[subject]} — Practice Test Report</h1>
    <h2>AI-Powered Exam Preparation Platform</h2>
  </div>

  <div class="meta">
    <div class="meta-item"><div class="label">Candidate</div><div class="value">${escapeHtml(userName)}</div></div>
    <div class="meta-item"><div class="label">Date</div><div class="value">${testDate}</div></div>
    <div class="meta-item"><div class="label">Score</div><div class="value">${result.score} / ${result.maxScore}</div></div>
    <div class="meta-item"><div class="label">Percentage</div><div class="value">${result.percentage}%</div></div>
    <div class="meta-item"><div class="label">Accuracy</div><div class="value">${result.correct}/${result.attempted}</div></div>
  </div>

  <div class="section">
    <h3>Summary Statistics</h3>
    <table>
      <tr><th>Total Questions</th><th>Attempted</th><th>Correct</th><th>Wrong</th><th>Unattempted</th><th>Topics</th></tr>
      <tr>
        <td>${result.totalQuestions}</td>
        <td>${result.attempted}</td>
        <td>${result.correct}</td>
        <td>${result.wrong}</td>
        <td>${result.unattempted}</td>
        <td>${topics.join(', ')}</td>
      </tr>
    </table>
  </div>

  <div class="section">
    <h3>Topic-Wise Performance</h3>
    <table>
      <tr><th>Topic</th><th>Total</th><th>Correct</th><th>Wrong</th><th>Unattempted</th><th>Accuracy</th></tr>
      ${topicRows}
    </table>
  </div>

  ${
    result.strengths.length > 0
      ? `<div class="section"><h3>Strengths</h3><p class="strengths">${result.strengths.join(', ')}</p></div>`
      : ''
  }
  ${
    result.weaknesses.length > 0
      ? `<div class="section"><h3>Areas for Improvement</h3><p class="weaknesses">${result.weaknesses.join(', ')}</p></div>`
      : ''
  }
  ${
    result.recommendations.length > 0
      ? `<div class="section"><h3>Study Recommendations</h3><ul class="recommendations">${result.recommendations.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul></div>`
      : ''
  }

  <div class="section">
    <h3>Detailed Question Review</h3>
    <table>
      <tr><th>#</th><th>Topic</th><th>Question</th><th>Options</th><th>Your Answer</th><th>Correct</th><th>Marks</th><th>Explanation</th></tr>
      ${questionRows}
    </table>
  </div>

  <div class="footer">
    Generated by CDS OTA Practice Platform — ${new Date().toISOString()}
  </div>
</body>
</html>`;
};

const escapeHtml = (text: string): string => {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
};

const getPuppeteerLaunchOptions = (): LaunchOptions => {
  const options: LaunchOptions = {
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
    ],
  };

  if (config.puppeteer.executablePath) {
    options.executablePath = config.puppeteer.executablePath;
    logger.debug('Using custom Puppeteer executable', {
      path: config.puppeteer.executablePath,
    });
  }

  return options;
};

export const generatePDFReport = async (
  testId: string,
  userId: string
): Promise<Buffer> => {
  const cacheKey = `pdf:${testId}`;
  const redis = getRedisClient();
  const cached = await redis.getBuffer(cacheKey);
  if (cached) return cached;

  const test = await Test.findOne({ _id: testId, userId });
  if (!test) throw new NotFoundError('Test not found');

  const { TestResult: TestResultModel } = await import('../../models/TestResult');
  const result = await TestResultModel.findOne({ testId });
  if (!result) throw new NotFoundError('Result not found');

  const user = await User.findById(userId);
  const userName = user?.name || 'Candidate';
  const testDate = test.createdAt.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const html = buildReportHTML(
    userName,
    testDate,
    result,
    test.config.topics,
    test.config.subject || 'general_studies'
  );

  const browser = await puppeteer.launch(getPuppeteerLaunchOptions());

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });
    const pdfBuffer = await page.pdf({
      format: 'A4',
      landscape: true,
      printBackground: true,
      margin: { top: '15mm', bottom: '15mm', left: '10mm', right: '10mm' },
    });

    const buffer = Buffer.from(pdfBuffer);
    await redis.setex(cacheKey, config.cache.pdfTtl, buffer);
    return buffer;
  } finally {
    await browser.close();
  }
};
