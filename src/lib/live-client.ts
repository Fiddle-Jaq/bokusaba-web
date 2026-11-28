/**
 * 配信 Worker（workers/live）の JSON を読み、StreamSchedule の行を並べ直す（ブラウザ側）。
 *
 * JSON の形（型はこのファイルの LivePayload。workers/live もここから読み込む）:
 *   { updatedAt: string, items: [{ channelId, videoId, title, status: "live" | "upcoming", startAt, url }] }
 *
 * 読めなかったとき（URL 未設定・Worker 未公開・通信エラー）は、ビルド時に出した手動の告知をそのまま残す。
 */
import { fmtShort, fmtTime } from "./status";

export interface LiveItem {
  channelId: string;
  videoId: string;
  title: string;
  status: "live" | "upcoming";
  startAt: string;
  url: string;
}

export interface LivePayload {
  updatedAt: string;
  items: LiveItem[];
}

interface Channel {
  id: string;
  member: string;
  color: string;
  avatar: string;
  href: string;
}

/** 手動の告知は、開始から3時間たったら古いものとして隠す */
const STALE_MS = 3 * 3_600_000;

function sortRows(rows: HTMLElement[]): HTMLElement[] {
  return rows.sort((a, b) => {
    const la = a.dataset.status === "live";
    const lb = b.dataset.status === "live";
    if (la !== lb) return la ? -1 : 1;
    return Date.parse(a.dataset.start ?? "") - Date.parse(b.dataset.start ?? "");
  });
}

function buildRow(tpl: HTMLTemplateElement, item: LiveItem, ch: Channel | undefined): HTMLElement {
  const li = (tpl.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLElement;
  const live = item.status === "live";
  li.dataset.status = item.status;
  li.dataset.start = item.startAt;
  if (live) li.classList.add("bs-stream--live");
  if (ch) li.style.setProperty("--member", ch.color);
  const img = li.querySelector("img");
  if (img && ch) img.src = ch.avatar;
  const badge = li.querySelector(".bs-badge");
  badge?.classList.add(live ? "bs-badge--live" : "bs-badge--soon");
  if (live && badge) {
    const dot = document.createElement("span");
    dot.className = "bs-badge__dot";
    dot.setAttribute("aria-hidden", "true");
    badge.prepend(dot);
  }
  const set = (sel: string, text: string) => {
    const el = li.querySelector(sel);
    if (el) el.textContent = text;
  };
  set(".bs-badge__text", live ? "LIVE 配信中" : "配信予定");
  set("[data-member]", ch?.member ?? "");
  set(".bs-stream__title", item.title);
  set(
    ".bs-stream__time",
    live
      ? `${fmtTime(item.startAt)} から配信中`
      : `${fmtShort(item.startAt)} ${fmtTime(item.startAt)}〜`,
  );
  const a = li.querySelector("a");
  if (a) {
    a.href = item.url;
    a.classList.add(live ? "bs-btn--primary" : "bs-btn--secondary");
    const label = a.querySelector("span");
    if (label) label.textContent = live ? "配信を見る" : "配信ページへ";
  }
  return li;
}

export async function mountStreams(root: HTMLElement): Promise<void> {
  const list = root.querySelector<HTMLElement>("[data-streams-list]");
  const empty = root.querySelector<HTMLElement>("[data-streams-empty]");
  const tpl = root.querySelector<HTMLTemplateElement>("template[data-streams-row]");
  if (!list || !empty || !tpl) return;

  const now = Date.now();
  // 手動の告知のうち、古くなったものを隠す
  const manual = [...list.querySelectorAll<HTMLElement>(":scope > li")].filter((li) => {
    const t = Date.parse(li.dataset.start ?? "");
    return Number.isNaN(t) || t + STALE_MS > now;
  });

  let fromWorker: HTMLElement[] = [];
  const url = root.dataset.liveUrl;
  if (url) {
    try {
      const res = await fetch(url, { headers: { accept: "application/json" } });
      if (res.ok) {
        const data = (await res.json()) as LivePayload;
        const channels = JSON.parse(
          root.querySelector("[data-streams-channels]")?.textContent ?? "[]",
        ) as Channel[];
        const byId = new Map(channels.map((c) => [c.id, c]));
        fromWorker = data.items
          .filter((i) => byId.has(i.channelId))
          .map((i) => buildRow(tpl, i, byId.get(i.channelId)));
      }
    } catch {
      // 通信できないときは手動の告知だけを出す
    }
  }

  const rows = sortRows([...fromWorker, ...manual]);
  list.replaceChildren(...rows);
  list.hidden = rows.length === 0;
  empty.hidden = rows.length > 0;
}
