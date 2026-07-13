import OpenAI from 'openai';
import { config } from '../../config';
import { LLMProvider, LLMCompletionOptions, LLMCompletionResult } from './llm.provider';

export class OpenAIProvider implements LLMProvider {
  readonly name = 'openai';
  private client: OpenAI;

  constructor() {
    if (!config.llm.openai.apiKey) {
      throw new Error('OPENAI_API_KEY is required when LLM_PROVIDER=openai');
    }
    this.client = new OpenAI({ apiKey: config.llm.openai.apiKey });
  }

  async complete(options: LLMCompletionOptions): Promise<LLMCompletionResult> {
    const start = Date.now();
    const response = await this.client.chat.completions.create({
      model: config.llm.openai.model,
      messages: [
        { role: 'system', content: options.systemPrompt },
        { role: 'user', content: options.userPrompt },
      ],
      temperature: options.temperature ?? 0.7,
      max_tokens: options.maxTokens ?? 16000,
      response_format: { type: 'json_object' },
    });

    const content = response.choices[0]?.message?.content || '';
    return {
      content,
      model: config.llm.openai.model,
      tokensUsed: response.usage?.total_tokens,
      latencyMs: Date.now() - start,
    };
  }
}
