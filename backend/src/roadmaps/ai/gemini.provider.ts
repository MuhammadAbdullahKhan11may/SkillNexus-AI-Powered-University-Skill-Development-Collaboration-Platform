import { GoogleGenAI, Type } from '@google/genai';
import { AiProvider } from './ai-provider';

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    steps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          duration: { type: Type.STRING },
          resources: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: { title: { type: Type.STRING }, url: { type: Type.STRING } },
              required: ['title', 'url'],
            },
          },
        },
        required: ['title', 'description', 'duration', 'resources'],
      },
    },
  },
  required: ['steps'],
};

export class GeminiProvider implements AiProvider {
  private readonly ai: GoogleGenAI;
  private readonly models: string[];

  /** GEMINI_FALLBACK_MODEL (optional) is tried when the main model is overloaded. */
  constructor(apiKey = process.env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL, fallback = process.env.GEMINI_FALLBACK_MODEL) {
    if (!apiKey) throw new Error('GEMINI_API_KEY is not set');
    if (!model) throw new Error('GEMINI_MODEL is not set (use a model ID from Google AI Studio)');
    this.ai = new GoogleGenAI({ apiKey });
    this.models = fallback && fallback !== model ? [model, fallback] : [model];
  }

  async generateJson(prompt: string): Promise<string> {
    let lastError: unknown;
    for (const model of this.models) {
      try {
        const res = await this.ai.models.generateContent({
          model,
          contents: prompt,
          config: { responseMimeType: 'application/json', responseSchema, temperature: 0.4 },
        });
        return res.text ?? '';
      } catch (e) {
        lastError = e; // try the next model, if any
      }
    }
    throw lastError;
  }
}
