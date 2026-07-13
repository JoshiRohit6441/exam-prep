import { config } from '../../config';
import { LLMProvider } from './llm.provider';
import { OpenAIProvider } from './openai.provider';
import { GeminiProvider } from './gemini.provider';

let providerInstance: LLMProvider | null = null;

export const getLLMProvider = (): LLMProvider => {
  if (!providerInstance) {
    switch (config.llm.provider) {
      case 'openai':
        providerInstance = new OpenAIProvider();
        break;
      case 'gemini':
        providerInstance = new GeminiProvider();
        break;
      default:
        throw new Error(`Unknown LLM provider: ${config.llm.provider}`);
    }
  }
  return providerInstance;
};
