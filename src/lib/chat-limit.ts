/**
 * Shared chat limiter for serverless.
 *
 * Configure either Upstash Redis (UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN)
 * or Vercel KV (KV_REST_API_URL + KV_REST_API_TOKEN). Both speak the Upstash REST API.
 * When neither pair is set, or Redis cannot be reached, the paid model is not called.
 */

export type LimitConfig = {
  ipHourly: number;
  ipDaily: number;
  globalDailyRequests: number;
  globalDailySpendUsd: number;
  inputUsdPerMTok: number;
  outputUsdPerMTok: number;
};

export type LimitDecision =
  | { ok: true; reservedMicros: number }
  | { ok: false; reason: "ip-hour" | "ip-day" | "global-requests" | "global-spend" };

const MICROS = 1_000_000;

function intEnv(name: string, fallback: number, min: number, max: number): number {
  const n = Number(process.env[name]);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(n)));
}

function floatEnv(name: string, fallback: number, min: number, max: number): number {
  const n = Number(process.env[name]);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function limitConfig(): LimitConfig {
  return {
    ipHourly: intEnv("CHAT_IP_HOURLY_LIMIT", 8, 1, 100),
    ipDaily: intEnv("CHAT_IP_DAILY_LIMIT", 24, 1, 500),
    globalDailyRequests: intEnv("CHAT_DAILY_REQUEST_CAP", 80, 1, 5000),
    globalDailySpendUsd: floatEnv("CHAT_DAILY_SPEND_CAP_USD", 2, 0.05, 100),
    // Conservative Haiku-class list price. Override if the invoice price differs.
    inputUsdPerMTok: floatEnv("CHAT_INPUT_USD_PER_MTOK", 1, 0.01, 100),
    outputUsdPerMTok: floatEnv("CHAT_OUTPUT_USD_PER_MTOK", 5, 0.01, 200),
  };
}

export function redisCredentials(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ""), token };
}

/** Worst-case USD for one chat turn: two model calls, padded input, 800 output tokens each. */
export function estimateRequestUsd(inputChars: number, prices: Pick<LimitConfig, "inputUsdPerMTok" | "outputUsdPerMTok">): number {
  const inputTokens = Math.ceil(Math.max(0, inputChars) / 4) * 2 * 1.5;
  const outputTokens = 800 * 2;
  const usd = (inputTokens / 1_000_000) * prices.inputUsdPerMTok + (outputTokens / 1_000_000) * prices.outputUsdPerMTok;
  return Math.max(0.01, usd);
}

export function usageUsd(
  usage: { input_tokens?: number | null; output_tokens?: number | null; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null },
  prices: Pick<LimitConfig, "inputUsdPerMTok" | "outputUsdPerMTok">
): number {
  const input = (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
  const output = usage.output_tokens ?? 0;
  return (input / 1_000_000) * prices.inputUsdPerMTok + (output / 1_000_000) * prices.outputUsdPerMTok;
}

export function toMicros(usd: number): number {
  return Math.max(1, Math.ceil(usd * MICROS));
}

export function dayStamp(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function hourStamp(now = new Date()): string {
  return now.toISOString().slice(0, 13);
}

type Command = (string | number)[];

async function pipeline(commands: Command[]): Promise<unknown[]> {
  const creds = redisCredentials();
  if (!creds) throw new Error("redis unconfigured");
  const res = await fetch(`${creds.url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${creds.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(commands.map((command) => command.map(String))),
    cache: "no-store",
    signal: AbortSignal.timeout(1500),
  });
  if (!res.ok) throw new Error(`redis ${res.status}`);
  const data = (await res.json()) as { result?: unknown; error?: string }[];
  if (!Array.isArray(data)) throw new Error("redis pipeline");
  return data.map((row) => {
    if (row && typeof row === "object" && row.error) throw new Error(String(row.error));
    return row?.result;
  });
}

function asNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** Bump a counter, creating it with a TTL on first use. Returns the value after the bump. */
async function bump(key: string, delta: number, ttlSeconds: number): Promise<number> {
  const [, value] = await pipeline([
    ["SET", key, 0, "NX", "EX", ttlSeconds],
    ["INCRBY", key, delta],
  ]);
  return asNumber(value);
}

async function add(key: string, delta: number): Promise<void> {
  await pipeline([["INCRBY", key, delta]]);
}

const mem = new Map<string, { n: number; reset: number }>();

/** Per-isolate cap used only when Redis is absent. Not a substitute for the shared limiter. */
export function memoryAllow(ip: string, limit = 20, windowMs = 60 * 60 * 1000): boolean {
  const now = Date.now();
  if (mem.size > 5000) {
    for (const [key, bucket] of mem) if (bucket.reset < now) mem.delete(key);
  }
  const bucket = mem.get(ip);
  if (!bucket || bucket.reset < now) {
    mem.set(ip, { n: 1, reset: now + windowMs });
    return true;
  }
  if (bucket.n >= limit) return false;
  bucket.n += 1;
  return true;
}

export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0] ?? headers.get("x-real-ip") ?? "unknown";
  const ip = forwarded.trim().replace(/[^a-zA-Z0-9:.]/g, "").slice(0, 64);
  return ip || "unknown";
}

export async function consumeIpLimit(ip: string, now = new Date()): Promise<"ok" | "ip-hour" | "ip-day"> {
  const cfg = limitConfig();
  const hourKey = `chat:ip:${ip}:h:${hourStamp(now)}`;
  const dayKey = `chat:ip:${ip}:d:${dayStamp(now)}`;
  const hour = await bump(hourKey, 1, 2 * 60 * 60);
  if (hour > cfg.ipHourly) return "ip-hour";
  const day = await bump(dayKey, 1, 3 * 24 * 60 * 60);
  if (day > cfg.ipDaily) return "ip-day";
  return "ok";
}

/**
 * Reserve a worst-case spend and a global request slot before calling the model.
 * Refund with `releaseModelBudget` when the call does not happen or costs less.
 */
export async function reserveModelBudget(reserveUsd: number, now = new Date()): Promise<LimitDecision> {
  const cfg = limitConfig();
  const day = dayStamp(now);
  const reqKey = `chat:req:${day}`;
  const spendKey = `chat:spend:${day}`;
  const requests = await bump(reqKey, 1, 3 * 24 * 60 * 60);
  if (requests > cfg.globalDailyRequests) {
    await add(reqKey, -1);
    return { ok: false, reason: "global-requests" };
  }
  const reservedMicros = toMicros(reserveUsd);
  const spend = await bump(spendKey, reservedMicros, 3 * 24 * 60 * 60);
  if (spend > Math.round(cfg.globalDailySpendUsd * MICROS)) {
    await add(spendKey, -reservedMicros);
    await add(reqKey, -1);
    return { ok: false, reason: "global-spend" };
  }
  return { ok: true, reservedMicros };
}

export async function releaseModelBudget(reservedMicros: number, actualUsd: number | null, now = new Date()): Promise<void> {
  const day = dayStamp(now);
  const spendKey = `chat:spend:${day}`;
  const actualMicros = actualUsd === null ? 0 : toMicros(actualUsd);
  const refund = reservedMicros - actualMicros;
  if (refund !== 0) await add(spendKey, -refund);
  if (actualUsd === null) await add(`chat:req:${day}`, -1);
}
