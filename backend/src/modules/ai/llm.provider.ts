export interface LLMCompletionOptions {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}

export interface LLMCompletionResult {
  content: string;
  model: string;
  tokensUsed?: number;
  latencyMs: number;
}

export interface LLMProvider {
  readonly name: string;
  complete(options: LLMCompletionOptions): Promise<LLMCompletionResult>;
}
