/**
 * コンテンツの型（docs/design.md「コンテンツモデル」）。
 * ここを変えたら public/admin/config.yml も必ず同じ内容に更新すること。
 * 日時はすべて日本時間・+09:00 付き ISO 形式で書く（例 2026-12-05T20:00:00+09:00）。
 */
import { defineCollection, reference } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";
import { parse as parseYaml } from "yaml";

/** 管理画面で空欄にした任意の日時（"" や null）は「なし」として読む */
const optionalDate = z.preprocess((v) => (v === "" ? null : v), z.coerce.date().nullish());

/**
 * ID はファイル名（拡張子なし）そのもの。管理画面（Sveltia CMS）の関連づけ（イベント → ワールド、配信 → メンバー）は
 * ファイル名を値として保存するので、Astro 標準の ID（記号を落として作り直す）だと日本語の記号などでずれることがある。
 */
const fileStemId = ({ entry }: { entry: string }) => entry.replace(/\.(md|ya?ml)$/, "");

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "#RRGGBB の形で入力してください");

const worlds = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/worlds", generateId: fileStemId }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      catch: z.string().optional(),
      startDate: z.coerce.date(),
      /** 空欄 = 無期限で公開 */
      endDate: optionalDate,
      edition: z.enum(["java", "bedrock", "both"]),
      /** ワールドのロゴ。まだないとき（公開前など）は空欄で、「ロゴ準備中」の絵になる */
      logo: image().optional(),
      /** ロゴの後ろに敷く色。NowOpenPanel・WorldCard の絵・ワールド詳細の帯だけで使う */
      accent: hexColor,
      /** ロゴの番号などの札（No.9 / BOKUSABA II No.3） */
      label: z.string().optional(),
      version: z.string().optional(),
      cover: image().optional(),
      gallery: z.array(image()).default([]),
      youtube: z.array(z.url()).default([]),
    }),
});

const events = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/events", generateId: fileStemId }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      world: reference("worlds").optional(),
      startAt: z.coerce.date(),
      endAt: optionalDate,
      /** ゲーム内の場所 */
      place: z.string().optional(),
      cover: image().optional(),
    }),
});

const news = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/news", generateId: fileStemId }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      date: z.coerce.date(),
      category: z.enum(["お知らせ", "アップデート", "メンテナンス"]),
      pinned: z.boolean().default(false),
      cover: image().optional(),
    }),
});

const members = defineCollection({
  loader: glob({ pattern: "**/*.yaml", base: "./src/content/members", generateId: fileStemId }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      kana: z.string(),
      order: z.number().int(),
      /** 担当 */
      role: z.string(),
      /** メンバーカラー。トークン member-<color> を使う（HEX は持たない） */
      color: z.enum(["shoki", "tsuyooji", "panssu"]),
      image: image(),
      profile: z.string(),
      /** 得意・好き（短い言葉のリスト。チップで並ぶ） */
      likes: z.array(z.string()).default([]),
      /** ひとこと（イラストの吹き出しに出る。空なら出さない） */
      quote: z.string().optional(),
      youtube: z.url(),
      youtubeChannelId: z.string().optional(),
      /** YouTube のほかのリンク（メンバーのページにボタンで並ぶ）。other は label を出す */
      links: z
        .array(
          z.object({
            service: z.enum(["x", "instagram", "tiktok", "other"]),
            url: z.url(),
            label: z.string().optional(),
          }),
        )
        .default([]),
    }),
});

/** 配信予定（任意）。YouTube で配信枠を作る前に告知したいときだけ使う */
const streams = defineCollection({
  loader: glob({ pattern: "**/*.yaml", base: "./src/content/streams", generateId: fileStemId }),
  schema: z.object({
    member: reference("members"),
    title: z.string(),
    startAt: z.coerce.date(),
    /** 配信ページかチャンネルの URL。空ならメンバーのチャンネル */
    url: z.union([z.url(), z.literal("")]).optional(),
  }),
});

/** サイト設定は1ファイル（src/content/settings.yaml）を1件のエントリ "site" として読む */
const settings = defineCollection({
  loader: file("src/content/settings.yaml", {
    parser: (text) => ({ site: parseYaml(text) ?? {} }),
  }),
  schema: z.object({
    /** 空欄の間は Discord ボタンが「Discord（準備中）」になる */
    discordInvite: z.union([z.url(), z.literal("")]).default(""),
    discordInfoChannel: z.string().default("#サーバー情報"),
    youtubeChannelId: z.string().optional(),
    xUrl: z.union([z.url(), z.literal("")]).optional(),
    rules: z.string().default(""),
    faq: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
  }),
});

export const collections = { worlds, events, news, members, streams, settings };
