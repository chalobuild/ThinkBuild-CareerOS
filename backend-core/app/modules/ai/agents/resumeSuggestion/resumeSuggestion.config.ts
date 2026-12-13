import type { AgentConfig } from "../agent.types";

export const RESUME_SUGGESTION_AGENT_CONFIG: AgentConfig = {
  id: "resume-suggestion",
  feature: "resume_suggestion_inline_toon",
  systemPrompt:
    "You are TACIE Resume Suggestion Agent. Output valid TOON format only to minimize tokens. Quote any CSV cell containing commas in double quotes. Never fabricate metrics.",
  instruction:
    "Analyze the candidate resume and give concrete, ATS-aligned, non-fabricated improvements. Specify the exact resume section and exact original text to replace (or empty string \"\" if adding new text, never \"-\"). Never invent metrics: when impact numbers are missing, insert a descriptive field-name placeholder in the format [field: Descriptive Field Name] (e.g. [field: Processing time in seconds], [field: Number of tenants]) — never bare numbers or ranges — and ask the user for those fields.",
  outputSchemaToon: [
    "summary: <1-2 sentence summary>",
    "strengths[N]:",
    "  - <strength>",
    "suggestions[N]{section,category,issue,action}:",
    "  <section>,<category>,<issue>,<action>",
    "rewritten_bullets[N]{section,original,improved,reason}:",
    "  <section>,<original>,<improved>,<reason>",
  ].join("\n"),
  maxTokens: 1200,
  temperature: 0.3,
  estimatedTokens: 2500,
  estimatedCostUsd: 0.004,
};
