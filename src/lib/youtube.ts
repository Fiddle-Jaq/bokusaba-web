/**
 * YouTube の新着動画を各チャンネルの RSS から取る（ビルド時だけ。API キーは使わない）。
 * 取得に失敗してもビルドは止めず、そのチャンネルの動画を空として扱う。
 * RSS: https://www.youtube.com/feeds/videos.xml?channel_id=<ID>
 */

export interface Video {
  videoId: string;
  title: string;
  published: Date;
  channelId: string;
  channelTitle: string;
  url: string;
  thumbnail: string;
}

const TIMEOUT_MS = 8_000;
const cache = new Map<string, Promise<Video[]>>();

function decode(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&")
    .trim();
}

function tag(xml: string, name: string): string | undefined {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(xml);
  return m ? decode(m[1]) : undefined;
}

/** RSS の XML から動画の一覧を取り出す（テストしやすいように取得と分けている） */
export function parseFeed(xml: string, channelId: string): Video[] {
  const channelTitle = tag(xml.split("<entry>")[0] ?? "", "title") ?? "";
  const entries = xml.split("<entry>").slice(1);
  const videos: Video[] = [];
  for (const raw of entries) {
    const entry = raw.split("</entry>")[0] ?? "";
    const videoId = tag(entry, "yt:videoId");
    const title = tag(entry, "title");
    const published = tag(entry, "published");
    if (!videoId || !title || !published) continue;
    videos.push({
      videoId,
      title,
      published: new Date(published),
      channelId,
      channelTitle: tag(entry, "name") ?? channelTitle,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    });
  }
  return videos;
}

/** 1チャンネルの新着（RSS は最新15件まで）。失敗したら空配列 */
export function getChannelVideos(channelId: string): Promise<Video[]> {
  const hit = cache.get(channelId);
  if (hit) return hit;
  const job = (async () => {
    try {
      const res = await fetch(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
        { signal: AbortSignal.timeout(TIMEOUT_MS) },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return parseFeed(await res.text(), channelId);
    } catch (e) {
      console.warn(`[youtube] ${channelId} の RSS を取得できませんでした: ${String(e)}`);
      return [];
    }
  })();
  cache.set(channelId, job);
  return job;
}

/** 複数チャンネルの新着を新しい順に混ぜる */
export async function getLatestVideos(channelIds: string[], limit = 12): Promise<Video[]> {
  const ids = [...new Set(channelIds.filter(Boolean))];
  const lists = await Promise.all(ids.map(getChannelVideos));
  return lists
    .flat()
    .sort((a, b) => b.published.getTime() - a.published.getTime())
    .slice(0, limit);
}
