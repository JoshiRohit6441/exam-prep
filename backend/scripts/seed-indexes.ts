import mongoose from 'mongoose';
import { config } from '../src/config';
import { logger } from '../src/utils/logger';

async function seedIndexes() {
  await mongoose.connect(config.mongo.uri);
  logger.info('Connected to MongoDB for index seeding');

  const db = mongoose.connection.db;
  if (!db) throw new Error('Database connection not established');

  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('tests').createIndex({ userId: 1, createdAt: -1 });
  await db.collection('tests').createIndex({ userId: 1, status: 1 });
  await db.collection('testresults').createIndex({ testId: 1 }, { unique: true });
  await db.collection('testresults').createIndex({ userId: 1, evaluatedAt: -1 });

  logger.info('MongoDB indexes created successfully');
  await mongoose.disconnect();
}

seedIndexes().catch((err) => {
  logger.error('Index seeding failed', { error: err.message });
  process.exit(1);
});
