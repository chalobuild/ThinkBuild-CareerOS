export interface AgentConfig {
  id: string;
  feature: string;
  systemPrompt: string;
  instruction: string;
  outputSchemaToon: string;
  maxTokens: number;
  temperature: number;
  estimatedTokens: number;
  estimatedCostUsd: number;
}
