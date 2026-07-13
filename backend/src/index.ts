import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import { config } from './config';
import { connectMongoDB, getMongoStatus } from './config/mongodb';
import { getRedisStatus } from './config/redis';
import { initQdrantCollection, getQdrantStatus } from './config/qdrant';
import { startIndexWorker } from './modules/vector/indexing.queue';
import { startGenerationWorker } from './modules/tests/generation.queue';
import { errorHandler, asyncHandler } from './middleware/errorHandler';
import { requestId } from './middleware/requestId';
import authRoutes from './modules/auth/auth.routes';
import testRoutes from './modules/tests/test.routes';
import analyticsRoutes from './modules/analytics/analytics.routes';
import { logger } from './utils/logger';

const app = express();

app.use(requestId);
app.use(helmet());
app.use(cors({ origin: config.frontendUrl, credentials: true }));
app.use(compression());
app.use(morgan('combined', { stream: { write: (msg) => logger.info(msg.trim()) } }));
app.use(express.json({ limit: '1mb' }));

app.get(
  '/api/health',
  asyncHandler(async (_req, res) => {
    const qdrantStatus = await getQdrantStatus();
    res.json({
      success: true,
      data: {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: {
          mongodb: getMongoStatus(),
          redis: getRedisStatus(),
          qdrant: qdrantStatus,
        },
      },
    });
  })
);

app.use('/api/auth', authRoutes);
app.use('/api/tests', testRoutes);
app.use('/api/analytics', analyticsRoutes);

app.use(errorHandler);

const start = async () => {
  try {
    await connectMongoDB();
    await initQdrantCollection();
    startIndexWorker();
    startGenerationWorker();

    app.listen(config.port, () => {
      logger.info(`Server running on port ${config.port}`, {
        env: config.nodeEnv,
        llmProvider: config.llm.provider,
      });
    });
  } catch (error) {
    logger.error('Failed to start server', { error: (error as Error).message });
    process.exit(1);
  }
};

start();

export default app;
