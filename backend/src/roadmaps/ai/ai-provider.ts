/** Any AI provider (Gemini, Grok, ...) only has to implement this one method. */
export interface AiProvider {
  /** Returns the raw JSON text produced by the model. */
  generateJson(prompt: string): Promise<string>;
}
export const AI_PROVIDER = Symbol('AI_PROVIDER');
