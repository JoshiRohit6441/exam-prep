import { QdrantClient } from '@qdrant/js-client-rest';
import { config } from './index';
import { logger } from '../utils/logger';

let qdrantClient: QdrantClient | null = null;

export const getQdrantClient = (): QdrantClient => {
  if (!qdrantClient) {
    qdrantClient = new QdrantClient({ url: config.qdrant.url });
  }
  return qdrantClient;
};

export const initQdrantCollection = async (): Promise<void> => {
  const client = getQdrantClient();
  const collectionName = config.qdrant.collection;

  try {
    const collections = await client.getCollections();
    const exists = collections.collections.some((c) => c.name === collectionName);

    if (!exists) {
      await client.createCollection(collectionName, {
        vectors: {
          size: config.embedding.dimension,
          distance: 'Cosine',
        },
      });

      await client.createPayloadIndex(collectionName, {
        field_name: 'userId',
        field_schema: 'keyword',
      });

      await client.createPayloadIndex(collectionName, {
        field_name: 'topic',
        field_schema: 'keyword',
      });

      logger.info(`Qdrant collection '${collectionName}' created`);
    } else {
      logger.info(`Qdrant collection '${collectionName}' already exists`);
    }
  } catch (error) {
    logger.error('Failed to initialize Qdrant collection', { error: (error as Error).message });
    throw error;
  }
};

export const getQdrantStatus = async (): Promise<string> => {
  try {
    await getQdrantClient().getCollections();
    return 'connected';
  } catch {
    return 'disconnected';
  }
};
