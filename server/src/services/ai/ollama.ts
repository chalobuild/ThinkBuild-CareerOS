import { env } from '../../config/env';
import type { AIProvider, ChatMessage, CompletionOptions } from './provider';

export class OllamaProvider implements AIProvider {
  readonly name = 'ollama';

  async isAvailable(): Promise<boolean> {
    try {
      const res = await fetch(`${env.OLLAMA_BASE_URL}/api/tags`, { signal: AbortSignal.timeout(2500) });
      return res.ok;
    } catch {
      return false;
    }
  }

  async chat(messages: ChatMessage[], opts: CompletionOptions = {}): Promise<string> {
    const res = await fetch(`${env.OLLAMA_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(env.AI_TIMEOUT_MS),
      body: JSON.stringify({
        model: env.OLLAMA_MODEL,
        messages,
        stream: false,
        format: opts.json ? 'json' : undefined,
        options: { temperature: opts.temperature ?? 0.3 },
      }),
    });
    if (!res.ok) throw new Error(`Ollama responded with ${res.status}`);
    const data = (await res.json()) as { message?: { content?: string } };
    return data.message?.content ?? '';
  }
}
