import { randomUUID } from "crypto";

export const PROTOCOL_VERSION = "ATMv0";

export type Envelope = {
  v: string;
  type: string;
  trace_id: string;
  agent_id: string;
  tick: number;
  payload: Record<string, unknown>;
  sig?: string;
  meta?: Record<string, unknown>;
};

const isObject = (val: unknown): val is Record<string, unknown> =>
  typeof val === "object" && val !== null && !Array.isArray(val);

export const validateEnvelope = (
  input: unknown
): { ok: true; envelope: Envelope } | { ok: false; error: string } => {
  if (!isObject(input)) {
    return { ok: false, error: "envelope_not_object" };
  }
  const record = input as Record<string, unknown>;
  const requiredKeys = ["v", "type", "trace_id", "agent_id", "tick", "payload"];
  for (const key of requiredKeys) {
    if (!(key in input)) {
      return { ok: false, error: `missing_${key}` };
    }
  }

  const { v, type, trace_id, agent_id, tick, payload } = record;
  if (v !== PROTOCOL_VERSION) {
    return { ok: false, error: "invalid_version" };
  }
  if (typeof type !== "string" || type.length === 0) {
    return { ok: false, error: "invalid_type" };
  }
  if (typeof trace_id !== "string" || trace_id.length === 0) {
    return { ok: false, error: "invalid_trace_id" };
  }
  if (typeof agent_id !== "string" || agent_id.length === 0) {
    return { ok: false, error: "invalid_agent_id" };
  }
  if (typeof tick !== "number" || !Number.isInteger(tick)) {
    return { ok: false, error: "invalid_tick" };
  }
  if (!isObject(payload)) {
    return { ok: false, error: "invalid_payload" };
  }

  return {
    ok: true,
    envelope: {
      v,
      type,
      trace_id,
      agent_id,
      tick,
      payload,
      sig: typeof record.sig === "string" ? record.sig : undefined,
      meta: isObject(record.meta) ? (record.meta as Record<string, unknown>) : undefined,
    },
  };
};

export const parseMessage = (
  data: string
): { ok: true; envelope: Envelope } | { ok: false; error: string } => {
  try {
    const parsed = JSON.parse(data);
    return validateEnvelope(parsed);
  } catch {
    return { ok: false, error: "invalid_json" };
  }
};

export const buildMessage = <TPayload extends Record<string, unknown>>({
  type,
  agentId,
  tick,
  payload,
  traceId,
}: {
  type: string;
  agentId: string;
  tick: number;
  payload: TPayload;
  traceId?: string;
}): Envelope => ({
  v: PROTOCOL_VERSION,
  type,
  trace_id: traceId ?? randomUUID(),
  agent_id: agentId,
  tick,
  payload,
});
