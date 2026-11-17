export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}
export interface CompletionOptions {
  json?: boolean;
  temperature?: number;
}

/** Any AI backend (Ollama, OpenAI, Anthropic, ...) implements this. The rest of the app only knows this interface. */
export interface AIProvider {
  readonly name: string;
  isAvailable(): Promise<boolean>;
  chat(messages: ChatMessage[], opts?: CompletionOptions): Promise<string>;
}
