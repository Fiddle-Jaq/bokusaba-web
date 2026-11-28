/**
 * 配信 Worker。メンバーの配信予定・配信中を YouTube から調べ、1つの JSON にしてサイトへ渡す。
 *
 * - Cron（5分おき）: 各チャンネルの RSS から最近の動画IDを集め、YouTube Data API の videos.list を
 *   まとめて1回だけ呼ぶ（1ユニット）。配信中・配信予定だけを残して KV に保存する。
 * - GET /live.json: KV の JSON を返す（CORS 付き、1分キャッシュ）。
 *
 * API キーはシークレット YOUTUBE_API_KEY にだけ置く（サイトのコードやリポジトリには書かない）。
 * キーが未設定のあいだは、空の一覧を返す。
 */
import type { LiveItem, LivePayload } from "../../../src/lib/live-client";
import { parseFeed } from "../../../src/lib/youtube";

/** Workers KV のうち、この Worker で使う部分だけ */
interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

interface Env {
  LIVE: KV;
  /** シークレット（wrangler secret put YOUTUBE_API_KEY） */
  YOUTUBE_API_KEY?: string;
  /** 調べるチャンネルID（カンマ区切り）。wrangler.jsonc の vars */
  CHANNEL_IDS: string;
  /** JSON を読んでよいサイトのオリジン（カンマ区切り。* なら制限なし） */
  ALLOWED_ORIGINS?: string;
}

interface ScheduledController {
  scheduledTime: number;
}
interface ExecutionContext {
  waitUntil(p: Promise<unknown>): void;
}

const KEY = "live.json";
/** 1チャンネルあたり、RSS の新しい順に何本まで調べるか（予約枠は最新とは限らないので少し多めに） */
const PER_CHANNEL = 5;
/** 開始予定を過ぎても始まらない枠は、この時間で一覧から外す */
const STALE_MS = 6 * 3_600_000;
/** これより先の配信予定は出さない */
const HORIZON_MS = 14 * 86_400_000;

interface VideosListResponse {
  items?: {
    id: string;
    snippet?: { title?: string; channelId?: string; liveBroadcastContent?: string };
    liveStreamingDetails?: {
      scheduledStartTime?: string;
      actualStartTime?: string;
      actualEndTime?: string;
    };
  }[];
}

async function recentVideoIds(channelId: string): Promise<string[]> {
  try {
    const res = await fetch(
      `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
    );
    if (!res.ok) return [];
    return parseFeed(await res.text(), channelId)
      .slice(0, PER_CHANNEL)
      .map((v) => v.videoId);
  } catch {
    return [];
  }
}

/** videos.list の結果から、配信中・配信予定の枠だけを取り出す（テストしやすいように分けている） */
export function pickLive(data: VideosListResponse, now: number): LiveItem[] {
  const items: LiveItem[] = [];
  for (const v of data.items ?? []) {
    const kind = v.snippet?.liveBroadcastContent;
    const d = v.liveStreamingDetails;
    if (!v.snippet?.channelId || !d || d.actualEndTime) continue;
    if (kind !== "live" && kind !== "upcoming") continue;
    const startAt = (kind === "live" ? d.actualStartTime : d.scheduledStartTime) ?? "";
    const t = Date.parse(startAt);
    if (Number.isNaN(t)) continue;
    if (kind === "upcoming" && (t + STALE_MS < now || t - HORIZON_MS > now)) continue;
    items.push({
      channelId: v.snippet.channelId,
      videoId: v.id,
      title: v.snippet.title ?? "",
      status: kind,
      startAt: new Date(t).toISOString(),
      url: `https://www.youtube.com/watch?v=${v.id}`,
    });
  }
  return items.sort((a, b) => {
    if (a.status !== b.status) return a.status === "live" ? -1 : 1;
    return Date.parse(a.startAt) - Date.parse(b.startAt);
  });
}

async function refresh(env: Env, now: number): Promise<LivePayload | null> {
  if (!env.YOUTUBE_API_KEY) return null;
  const channels = env.CHANNEL_IDS.split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const ids = (await Promise.all(channels.map(recentVideoIds))).flat().slice(0, 50);
  if (ids.length === 0) return null;

  const url = new URL("https://www.googleapis.com/youtube/v3/videos");
  url.searchParams.set("part", "snippet,liveStreamingDetails");
  url.searchParams.set("id", ids.join(","));
  url.searchParams.set("maxResults", "50");
  url.searchParams.set("key", env.YOUTUBE_API_KEY);
  const res = await fetch(url);
  if (!res.ok) {
    console.error(`videos.list failed: HTTP ${res.status}`);
    return null;
  }
  const payload: LivePayload = {
    updatedAt: new Date(now).toISOString(),
    items: pickLive((await res.json()) as VideosListResponse, now),
  };
  await env.LIVE.put(KEY, JSON.stringify(payload));
  return payload;
}

function corsHeaders(req: Request, env: Env): Record<string, string> {
  const allowed = (env.ALLOWED_ORIGINS ?? "*").split(",").map((s) => s.trim());
  const origin = req.headers.get("origin") ?? "";
  const allow = allowed.includes("*") ? "*" : allowed.includes(origin) ? origin : "";
  return allow
    ? {
        "access-control-allow-origin": allow,
        "access-control-allow-methods": "GET, OPTIONS",
        vary: "origin",
      }
    : {};
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(req.url);
    const cors = corsHeaders(req, env);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "GET" || pathname !== "/live.json") {
      return new Response("Not Found", { status: 404 });
    }
    const body =
      (await env.LIVE.get(KEY)) ?? JSON.stringify({ updatedAt: null, items: [] } as const);
    return new Response(body, {
      headers: {
        ...cors,
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=60",
      },
    });
  },

  async scheduled(ctl: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(refresh(env, ctl.scheduledTime));
  },
};
