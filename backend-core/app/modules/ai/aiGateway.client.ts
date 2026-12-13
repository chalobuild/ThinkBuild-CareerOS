import { config } from "../../config/config";

export interface GatewayGenerateRequest {
  model?: string;
  system_prompt?: string;
  prompt: string;
  temperature?: number;
  max_tokens?: number;
  stream?: boolean;
}

export interface GatewayGenerateResponse {
  text: string;
  model: string;
  tokens_in: number;
  tokens_out: number;
  cached?: boolean;
}

export class AiGatewayError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "AiGatewayError";
    this.status = status;
  }
}

async function callGateway<T>(
  path: string,
  opts: {
    method?: "GET" | "POST";
    body?: unknown;
    requestId: string;
    collegeId: string;
    userId: string;
  }
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.AI_GATEWAY_TIMEOUT_MS);

  try {
    const res = await fetch(`${config.AI_GATEWAY_URL.replace(/\/+$/, "")}${path}`, {
      method: opts.method ?? "POST",
      headers: {
        "Content-Type": "application/json",
        ...(config.AI_GATEWAY_API_KEY
          ? { "X-API-Key": config.AI_GATEWAY_API_KEY }
          : {}),
        "Idempotency-Key": opts.requestId,
        "X-Request-ID": opts.requestId,
        "X-Tenant-ID": opts.collegeId,
        "X-User-ID": opts.userId,
      },
      ...(opts.body ? { body: JSON.stringify(opts.body) } : {}),
      signal: controller.signal,
    });

    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      throw new AiGatewayError(
        typeof json.error === "string" ? json.error : `ai-gateway error (${res.status})`,
        res.status
      );
    }
    return json as T;
  } finally {
    clearTimeout(timeout);
  }
}

export const aiGatewayClient = {
  generate: (
    payload: GatewayGenerateRequest,
    meta: { requestId: string; collegeId: string; userId: string }
  ) => callGateway<GatewayGenerateResponse>("/v1/generate", { body: payload, ...meta }),

  chatTurn: (
    payload: Record<string, unknown>,
    meta: { requestId: string; collegeId: string; userId: string }
  ) => callGateway<Record<string, unknown>>("/v1/chat/turn", { body: payload, ...meta }),

  startWorkflowRun: (
    workflowName: string,
    payload: Record<string, unknown>,
    meta: { requestId: string; collegeId: string; userId: string; sync?: boolean }
  ) =>
    callGateway<Record<string, unknown>>(
      `/v1/workflows/${workflowName}/runs${meta.sync ? "?sync=true" : ""}`,
      {
        body: payload,
        ...meta,
      }
    ),

  getRunStatus: (
    runId: string,
    meta: { requestId: string; collegeId: string; userId: string }
  ) =>
    callGateway<Record<string, unknown>>(`/v1/runs/${runId}`, {
      method: "GET",
      ...meta,
    }),
};