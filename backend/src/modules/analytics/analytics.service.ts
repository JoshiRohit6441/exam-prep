import { TestResult } from '../../models/TestResult';
import { Test } from '../../models/Test';
import { cacheGet, cacheSet } from '../../config/redis';
import { config } from '../../config';
import { TestTopic, TopicTrend, AnalyticsOverview } from '@cds-ota/shared';

export const getAnalyticsOverview = async (userId: string): Promise<AnalyticsOverview> => {
  const cacheKey = `analytics:overview:${userId}`;
  const cached = await cacheGet<AnalyticsOverview>(cacheKey);
  if (cached) return cached;

  const results = await TestResult.find({ userId }).sort({ evaluatedAt: -1 });
  const tests = await Test.find({ userId, status: 'evaluated' })
    .sort({ createdAt: -1 })
    .limit(5)
    .select('config score percentage createdAt');

  if (results.length === 0) {
    const empty: AnalyticsOverview = {
      totalTests: 0,
      averageScore: 0,
      averageAccuracy: 0,
      bestScore: 0,
      recentTests: [],
    };
    return empty;
  }

  const totalScore = results.reduce((sum, r) => sum + r.score, 0);
  const totalAccuracy = results.reduce((sum, r) => sum + r.percentage, 0);
  const bestScore = Math.max(...results.map((r) => r.score));

  const overview: AnalyticsOverview = {
    totalTests: results.length,
    averageScore: Math.round((totalScore / results.length) * 100) / 100,
    averageAccuracy: Math.round((totalAccuracy / results.length) * 100) / 100,
    bestScore,
    recentTests: tests.map((t) => ({
      testId: t._id.toString(),
      score: t.score || 0,
      percentage: t.percentage || 0,
      createdAt: t.createdAt.toISOString(),
      subject: t.config.subject || 'general_studies',
      topics: t.config.topics,
    })),
  };

  await cacheSet(cacheKey, overview, config.cache.analyticsTtl);
  return overview;
};

export const getTopicTrends = async (userId: string): Promise<TopicTrend[]> => {
  const cacheKey = `analytics:topics:${userId}`;
  const cached = await cacheGet<TopicTrend[]>(cacheKey);
  if (cached) return cached;

  const results = await TestResult.find({ userId }).sort({ evaluatedAt: 1 });

  const topicStats = new Map<TestTopic, { accuracies: number[]; count: number }>();

  for (const result of results) {
    for (const breakdown of result.topicBreakdown) {
      const topic = breakdown.topic as TestTopic;
      if (!topicStats.has(topic)) {
        topicStats.set(topic, { accuracies: [], count: 0 });
      }
      const stats = topicStats.get(topic)!;
      if (breakdown.total > 0) {
        stats.accuracies.push(breakdown.accuracy);
        stats.count++;
      }
    }
  }

  const trends: TopicTrend[] = Array.from(topicStats.entries()).map(([topic, stats]) => {
    const avgAccuracy =
      stats.accuracies.length > 0
        ? Math.round(
            (stats.accuracies.reduce((a, b) => a + b, 0) / stats.accuracies.length) * 100
          ) / 100
        : 0;

    let trend: 'improving' | 'declining' | 'stable' = 'stable';
    if (stats.accuracies.length >= 2) {
      const recent = stats.accuracies.slice(-3);
      const older = stats.accuracies.slice(0, -3);
      if (older.length > 0) {
        const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
        const olderAvg = older.reduce((a, b) => a + b, 0) / older.length;
        if (recentAvg > olderAvg + 5) trend = 'improving';
        else if (recentAvg < olderAvg - 5) trend = 'declining';
      }
    }

    return {
      topic,
      testsAttempted: stats.count,
      averageAccuracy: avgAccuracy,
      trend,
    };
  });

  await cacheSet(cacheKey, trends, config.cache.analyticsTtl);
  return trends;
};
