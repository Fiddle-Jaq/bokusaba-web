/**
 * 公開中・もうすぐ・終了の判定と、日本時間の日付表示。
 * ビルド時（.astro）とブラウザ（<script>）の両方からこのファイルだけを使う。
 * 各ページで独自に日付を比較しないこと。
 */

export type DateLike = string | number | Date;
export type Status = "open" | "soon" | "ended";

const DAY = 86_400_000;
const JST_OFFSET = 9 * 3_600_000;
const DOW = ["日", "月", "火", "水", "木", "金", "土"] as const;

export function toDate(v: DateLike): Date {
  return v instanceof Date ? v : new Date(v);
}

function toTime(v: DateLike | undefined | null): number {
  return v == null ? Date.now() : toDate(v).getTime();
}

/** `now < start` → soon、`end` があり `now > end` → ended、それ以外 → open。end が空なら無期限。 */
export function getStatus(start: DateLike, end?: DateLike | null, now?: DateLike): Status {
  const n = toTime(now);
  if (n < toDate(start).getTime()) return "soon";
  if (end != null && end !== "" && n > toDate(end).getTime()) return "ended";
  return "open";
}

/** target までの残り日数（切り上げ、0未満は0）。 */
export function daysUntil(target: DateLike, now?: DateLike): number {
  return Math.max(0, Math.ceil((toDate(target).getTime() - toTime(now)) / DAY));
}

/** accent が濃い色（相対輝度 0.2 未満）なら true。ネオン風ロゴのベタ影を外すのに使う。 */
export function isDarkColor(hex: string | undefined | null): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? "").trim());
  if (!m) return false;
  const n = Number.parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.2;
}

/** 見る人の端末の時計に関係なく、日本時間の暦で扱うための Date（UTC のフィールドが JST になる）。 */
function jst(d: DateLike): Date {
  return new Date(toDate(d).getTime() + JST_OFFSET);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** `2026.12.05 (土)` */
export function fmtDate(d: DateLike): string {
  const j = jst(d);
  return `${j.getUTCFullYear()}.${pad(j.getUTCMonth() + 1)}.${pad(j.getUTCDate())} (${DOW[j.getUTCDay()]})`;
}

/** `12/5 (土)` */
export function fmtShort(d: DateLike): string {
  const j = jst(d);
  return `${j.getUTCMonth() + 1}/${j.getUTCDate()} (${DOW[j.getUTCDay()]})`;
}

/** `20:00` */
export function fmtTime(d: DateLike): string {
  const j = jst(d);
  return `${pad(j.getUTCHours())}:${pad(j.getUTCMinutes())}`;
}

/** 日本時間の年・月（1〜12）・日・曜日。 */
export function jstParts(d: DateLike): { year: number; month: number; day: number; dow: string } {
  const j = jst(d);
  return {
    year: j.getUTCFullYear(),
    month: j.getUTCMonth() + 1,
    day: j.getUTCDate(),
    dow: DOW[j.getUTCDay()],
  };
}

export const STATUS_LABEL = {
  open: "公開中",
  soon: "もうすぐ",
  ended: "終了",
  live: "LIVE 配信中",
  upcoming: "配信予定",
} as const;

export const EVENT_LABEL: Record<Status, string> = {
  open: "開催中",
  soon: "開催予定",
  ended: "終了",
};
