/**
 * リンクのボタンに使うサービスのロゴ（20px・インク色の1色で使う）。
 * YouTube・X・Instagram・TikTok は Simple Icons（https://simpleicons.org/ 、CC0 1.0）の形をそのまま使う。
 * 各サービスのブランドガイドラインで形の変更は認められていないので、パスは書き換えない。
 * 「その他」のチェーンはこのサイトで描いたもの。
 */
import instagram from "./instagram.svg?raw";
import link from "./link.svg?raw";
import tiktok from "./tiktok.svg?raw";
import x from "./x.svg?raw";
import youtube from "./youtube.svg?raw";

export type LinkService = "youtube" | "x" | "instagram" | "tiktok" | "other";

export const LINK_SERVICES: Record<LinkService, { label: string; icon: string }> = {
  youtube: { label: "YouTube", icon: youtube },
  x: { label: "X", icon: x },
  instagram: { label: "Instagram", icon: instagram },
  tiktok: { label: "TikTok", icon: tiktok },
  other: { label: "リンク", icon: link },
};
