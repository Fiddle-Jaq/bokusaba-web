/**
 * 配信欄（StreamSchedule）に渡すデータ。
 * - getStreamChannels: 配信 Worker の JSON のチャンネルIDから、メンバー名・色・アイコンを引く表
 * - getStreamItems: 管理画面の「配信予定」（手動の告知）のうち、まだ終わっていないもの
 */

import { getCollection, getEntry } from "astro:content";
import type { ImageMetadata } from "astro";
import ojipanLogo from "../assets/logos/ojipan-logo.webp";
import type { StreamItem } from "../components/StreamSchedule.astro";
import { getMembersSorted, getSettings, MEMBER_COLORS } from "./content";

export interface StreamChannel {
  id: string;
  member: string;
  color: string;
  avatar: ImageMetadata;
  href: string;
}

export async function getStreamChannels(): Promise<StreamChannel[]> {
  const settings = await getSettings();
  const members = await getMembersSorted();
  const list: StreamChannel[] = members
    .filter((m) => m.data.youtubeChannelId)
    .map((m) => ({
      id: m.data.youtubeChannelId as string,
      member: m.data.name,
      color: MEMBER_COLORS[m.data.color].color,
      avatar: m.data.image,
      href: m.data.youtube,
    }));
  if (settings.youtubeChannelId) {
    list.unshift({
      id: settings.youtubeChannelId,
      member: "おじパンミュージック",
      // メンバー色はメンバーの情報にだけ使うので、公式チャンネルは線と同じ ink
      color: "var(--ink)",
      avatar: ojipanLogo,
      href: "https://youtube.com/@oji-pan-music",
    });
  }
  return list;
}

/** 開始から3時間以内のものまでを「これからの配信」として出す */
export async function getStreamItems(now = Date.now()): Promise<StreamItem[]> {
  const streams = await getCollection("streams");
  const items: StreamItem[] = [];
  for (const s of streams) {
    if (s.data.startAt.getTime() + 3 * 3_600_000 < now) continue;
    const m = await getEntry(s.data.member);
    if (!m) continue;
    items.push({
      member: m.data.name,
      color: MEMBER_COLORS[m.data.color].color,
      avatar: m.data.image,
      platform: "YouTube",
      title: s.data.title,
      startAt: s.data.startAt,
      status: "upcoming",
      href: s.data.url || m.data.youtube,
    });
  }
  return items;
}
