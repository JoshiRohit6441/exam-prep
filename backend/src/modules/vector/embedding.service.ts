import OpenAI from 'openai';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../../config';
import { logger } from '../../utils/logger';

export class EmbeddingService {
  private openaiClient?: OpenAI;
  private geminiClient?: GoogleGenerativeAI;

  constructor() {
    if (config.embedding.provider === 'openai' && config.llm.openai.apiKey) {
      this.openaiClient = new OpenAI({ apiKey: config.llm.openai.apiKey });
    }
    if (config.embedding.provider === 'gemini' && config.llm.gemini.apiKey) {
      this.geminiClient = new GoogleGenerativeAI(config.llm.gemini.apiKey);
    }
  }

  async embed(text: string): Promise<number[]> {
    if (config.embedding.provider === 'openai' && this.openaiClient) {
      return this.embedOpenAI(text);
    }
    if (config.embedding.provider === 'gemini' && this.geminiClient) {
      return this.embedGemini(text);
    }
    throw new Error('No embedding provider configured. Set OPENAI_API_KEY or GEMINI_API_KEY.');
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    return Promise.all(texts.map((t) => this.embed(t)));
  }

  private async embedOpenAI(text: string): Promise<number[]> {
    const response = await this.openaiClient!.embeddings.create({
      model: config.embedding.model,
      input: text,
    });
    return response.data[0].embedding;
  }

  private async embedGemini(text: string): Promise<number[]> {
    const model = this.geminiClient!.getGenerativeModel({ model: 'text-embedding-004' });
    const result = await model.embedContent(text);
    const values = result.embedding.values;
    if (values.length !== config.embedding.dimension) {
      logger.warn('Gemini embedding dimension mismatch, padding/truncating');
      const padded = new Array(config.embedding.dimension).fill(0);
      values.forEach((v, i) => {
        if (i < config.embedding.dimension) padded[i] = v;
      });
      return padded;
    }
    return values;
  }
}

let embeddingService: EmbeddingService | null = null;

export const getEmbeddingService = (): EmbeddingService => {
  if (!embeddingService) {
    embeddingService = new EmbeddingService();
  }
  return embeddingService;
};
