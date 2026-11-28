/**
 * コレクションを読み出す共通の関数。並び順や状態の判定はここと status.ts に集め、各ページで独自に書かない。
 */
import { type CollectionEntry, getCollection, getEntry } from "astro:content";
import { type DateLike, getStatus, type Status } from "./status";

export type WorldEntry = CollectionEntry<"worlds">;
export type EventEntry = CollectionEntry<"events">;
export type NewsEntry = CollectionEntry<"news">;
export type MemberEntry = CollectionEntry<"members">;

const STATUS_ORDER: Record<Status, number> = { open: 0, soon: 1, ended: 2 };

export async function getSettings() {
  const entry = await getEntry("settings", "site");
  if (!entry) throw new Error("src/content/settings.yaml が読み込めません");
  return entry.data;
}

export function worldStatus(w: WorldEntry, now?: DateLike): Status {
  return getStatus(w.data.startDate, w.data.endDate, now);
}

/** 公開中 → もうすぐ（始まるのが早い順）→ 終了（新しい順） */
export async function getWorldsSorted(now?: DateLike): Promise<WorldEntry[]> {
  const worlds = await getCollection("worlds");
  return worlds.sort((a, b) => {
    const sa = worldStatus(a, now);
    const sb = worldStatus(b, now);
    if (sa !== sb) return STATUS_ORDER[sa] - STATUS_ORDER[sb];
    const ta = a.data.startDate.getTime();
    const tb = b.data.startDate.getTime();
    return sa === "soon" ? ta - tb : tb - ta;
  });
}

/** トップの NOW OPEN に出すワールド。公開中があればそれ、なければ次に始まるもの、どちらもなければ undefined */
export async function getFeaturedWorld(now?: DateLike): Promise<WorldEntry | undefined> {
  const worlds = await getWorldsSorted(now);
  return worlds.find((w) => worldStatus(w, now) !== "ended");
}

export function eventStatus(e: EventEntry, now?: DateLike): Status {
  return getStatus(e.data.startAt, e.data.endAt ?? e.data.startAt, now);
}

/** 開催中 → 開催予定（早い順）→ 終了（新しい順） */
export async function getEventsSorted(now?: DateLike): Promise<EventEntry[]> {
  const events = await getCollection("events");
  return events.sort((a, b) => {
    const sa = eventStatus(a, now);
    const sb = eventStatus(b, now);
    if (sa !== sb) return STATUS_ORDER[sa] - STATUS_ORDER[sb];
    const ta = a.data.startAt.getTime();
    const tb = b.data.startAt.getTime();
    return sa === "ended" ? tb - ta : ta - tb;
  });
}

/** ピン留め → 新しい順 */
export async function getNewsSorted(): Promise<NewsEntry[]> {
  const news = await getCollection("news");
  return news.sort((a, b) => {
    if (a.data.pinned !== b.data.pinned) return a.data.pinned ? -1 : 1;
    return b.data.date.getTime() - a.data.date.getTime();
  });
}

export async function getMembersSorted(): Promise<MemberEntry[]> {
  const members = await getCollection("members");
  return members.sort((a, b) => a.data.order - b.data.order);
}

/** メンバー色のトークンと、その上に置く文字色（README「面の上の文字」） */
export const MEMBER_COLORS = {
  shoki: { color: "var(--member-shoki)", ink: "var(--on-dark)" },
  tsuyooji: { color: "var(--member-tsuyooji)", ink: "var(--ink)" },
  panssu: { color: "var(--member-panssu)", ink: "var(--on-dark)" },
} as const;

/** 左右交互の傾き */
export function tiltAt(i: number): string {
  return ["var(--tilt-left)", "var(--tilt-right)", "-1deg", "1deg"][i % 4];
}

export const worldHref = (w: WorldEntry) => `/worlds/${w.id}/`;
export const eventHref = (e: EventEntry) => `/events/${e.id}/`;
export const newsHref = (n: NewsEntry) => `/news/${n.id}/`;
