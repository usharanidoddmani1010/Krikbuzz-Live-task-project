import { GoogleGenerativeAI } from '@google/generative-ai';

export interface AiProvider {
  generate(prompt: string, timeoutMs?: number): Promise<string>;
}

function withTimeout<T>(operation: Promise<T>, timeoutMs: number) {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('AI request timed out')), timeoutMs);
    operation.then(value => { clearTimeout(timer); resolve(value); }, error => { clearTimeout(timer); reject(error); });
  });
}

export class GeminiProvider implements AiProvider {
  private readonly client: GoogleGenerativeAI;
  constructor(apiKey: string, private readonly modelName = 'gemini-3.5-flash-lite') { this.client = new GoogleGenerativeAI(apiKey); }
  async generate(prompt: string, timeoutMs = 20000) {
    const model = this.client.getGenerativeModel({ model: this.modelName });
    const result = await withTimeout(model.generateContent(prompt), timeoutMs);
    return result.response.text().trim();
  }
}

export function createAiProvider(apiKey: string | undefined, modelName = 'gemini-3.5-flash-lite'): AiProvider | undefined {
  return apiKey?.trim() ? new GeminiProvider(apiKey, modelName) : undefined;
}
