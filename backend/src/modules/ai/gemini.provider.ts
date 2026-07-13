import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../../config';
import { LLMProvider, LLMCompletionOptions, LLMCompletionResult } from './llm.provider';

export class GeminiProvider implements LLMProvider {
  readonly name = 'gemini';
  private client: GoogleGenerativeAI;

  constructor() {
    if (!config.llm.gemini.apiKey) {
      throw new Error('GEMINI_API_KEY is required when LLM_PROVIDER=gemini');
    }
    this.client = new GoogleGenerativeAI(config.llm.gemini.apiKey);
  }

  async complete(options: LLMCompletionOptions): Promise<LLMCompletionResult> {
    const start = Date.now();
    const model = this.client.getGenerativeModel({
      model: config.llm.gemini.model,
      generationConfig: {
        temperature: options.temperature ?? 0.7,
        maxOutputTokens: options.maxTokens ?? 16000,
        responseMimeType: 'application/json',
      },
    });

    const prompt = `${options.systemPrompt}\n\n${options.userPrompt}`;
    const result = await model.generateContent(prompt);
    const content = result.response.text();

    return {
      content,
      model: config.llm.gemini.model,
      tokensUsed: result.response.usageMetadata?.totalTokenCount,
      latencyMs: Date.now() - start,
    };
  }
}
