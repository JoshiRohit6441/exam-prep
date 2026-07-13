import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function requireEnv(key: string, defaultValue?: string): string {
  const value = process.env[key] ?? defaultValue;
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',

  jwt: {
    secret: requireEnv('JWT_SECRET', 'dev-secret-change-in-production'),
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },

  mongo: {
    uri: process.env.MONGO_URI || 'mongodb://localhost:27017/cds_ota',
  },

  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
  },

  qdrant: {
    url: process.env.QDRANT_URL || 'http://localhost:6333',
    collection: process.env.QDRANT_COLLECTION || 'user_questions',
    similarityThreshold: parseFloat(process.env.SIMILARITY_THRESHOLD || '0.85'),
  },

  llm: {
    provider: (process.env.LLM_PROVIDER || 'openai') as 'openai' | 'gemini',
    openai: {
      apiKey: process.env.OPENAI_API_KEY || '',
      model: process.env.OPENAI_MODEL || 'gpt-4o',
    },
    gemini: {
      apiKey: process.env.GEMINI_API_KEY || '',
      model: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    },
  },

  embedding: {
    provider: (process.env.EMBEDDING_PROVIDER || 'openai') as 'openai' | 'gemini',
    model: process.env.EMBEDDING_MODEL || 'text-embedding-3-small',
    dimension: 1536,
  },

  rateLimit: {
    generationPerHour: parseInt(process.env.GENERATION_RATE_LIMIT_PER_HOUR || '2', 10),
  },

  cache: {
    pdfTtl: parseInt(process.env.PDF_CACHE_TTL || '3600', 10),
    analyticsTtl: parseInt(process.env.ANALYTICS_CACHE_TTL || '300', 10),
    testSessionTtl: 86400,
  },

  puppeteer: {
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '',
    skipDownload: process.env.PUPPETEER_SKIP_CHROMIUM_DOWNLOAD === 'true',
  },
};

export default config;
