/**
 * 管理画面の「サイト設定」に書かれた短い文章（ルール・FAQ）を HTML にする。
 * 対応するのは段落・「- 」の箇条書き・**太字**・#チャンネル名 だけ。HTML はすべてエスケープする。
 */

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function inline(s: string): string {
  return escapeHtml(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s（(「])(#[^\s#、。）)」]+)/g, "$1<code>$2</code>");
}

export function renderSimpleText(text: string): string {
  const out: string[] = [];
  let list: string[] = [];
  let para: string[] = [];
  const flushList = () => {
    if (list.length) out.push(`<ul>${list.map((li) => `<li>${inline(li)}</li>`).join("")}</ul>`);
    list = [];
  };
  const flushPara = () => {
    if (para.length) out.push(`<p>${para.map(inline).join("<br>")}</p>`);
    para = [];
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "") {
      flushList();
      flushPara();
    } else if (/^[-*・]\s*/.test(line)) {
      flushPara();
      list.push(line.replace(/^[-*・]\s*/, ""));
    } else {
      flushList();
      para.push(line);
    }
  }
  flushList();
  flushPara();
  return out.join("");
}

/** YouTube の URL から動画 ID を取り出す（watch?v= / youtu.be / shorts / live に対応） */
export function youtubeId(url: string): string | undefined {
  try {
    const u = new URL(url);
    if (u.hostname === "youtu.be") return u.pathname.slice(1) || undefined;
    if (u.searchParams.get("v")) return u.searchParams.get("v") ?? undefined;
    const m = /^\/(?:shorts|live|embed)\/([\w-]{6,})/.exec(u.pathname);
    return m?.[1];
  } catch {
    return undefined;
  }
}
