/**
 * メンバーのイラストのまわりに散らす形（飾り）。
 * 形は1人2種類で、このフォルダの SVG（viewBox 0 0 24 24、塗りは currentColor）を差し替えれば変わる。
 * くり抜きに見せる部分は class="deco-cut"（塗り）か class="deco-cut-line"（線）を付けると paper の色になる。
 */
import cardPanssu from "./card-panssu.svg?raw";
import cardShoki from "./card-shoki.svg?raw";
import cardTsuyooji from "./card-tsuyooji.svg?raw";
import panssuDrop from "./panssu-drop.svg?raw";
import panssuPalette from "./panssu-palette.svg?raw";
import shokiNote from "./shoki-note.svg?raw";
import shokiNotes from "./shoki-notes.svg?raw";
import tsuyoojiDumbbell from "./tsuyooji-dumbbell.svg?raw";
import tsuyoojiStopwatch from "./tsuyooji-stopwatch.svg?raw";

export type MemberKey = "shoki" | "tsuyooji" | "panssu";

/** 1人2種類の形（交互に置く） */
export const DECO_SHAPES: Record<MemberKey, [string, string]> = {
  shoki: [shokiNote, shokiNotes],
  tsuyooji: [tsuyoojiDumbbell, tsuyoojiStopwatch],
  panssu: [panssuPalette, panssuDrop],
};

/**
 * メンバーページの紹介カードの帯に、名前の右へうすく置くイラスト。
 * class="deco-cut" の部分は帯の色でくり抜いたように見せる。
 */
export const CARD_DECO: Record<MemberKey, string> = {
  shoki: cardShoki,
  tsuyooji: cardTsuyooji,
  panssu: cardPanssu,
};

/** 台（正方形の舞台）に対するイラストの幅の割合。MemberSticker の CSS と合わせる */
export const ART_RATIO = 0.64;
/** タイルはイラストの 1.15 倍 */
export const TILE_RATIO = ART_RATIO * 1.15;

export interface DecoPlacement {
  /** 舞台の左上からの位置（0〜1、形の中心） */
  x: number;
  y: number;
  /** 大きさ（px） */
  size: number;
  /** 向き（deg） */
  rotate: number;
  /** 0 か 1（DECO_SHAPES のどちらの形か） */
  shape: 0 | 1;
}

/** 文字列から決まる乱数（mulberry32）。同じ人なら毎回同じ並びになる */
function seeded(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 形の置き場所を決める。イラストのまわりを count 個の扇形に分けて、1区画に1個ずつ置く。
 * イラスト（楕円とみなす）の外側で、舞台の内側に収まる範囲に置くので、名前やイラストとは重ならない。
 * @param stagePx 想定する舞台のいちばん狭い幅（px）。形の大きさ（px）を割合に直すのに使う
 */
export function placeDeco(key: string, count: number, stagePx: number): DecoPlacement[] {
  const rand = seeded(`${key}:${count}`);
  const between = (min: number, max: number) => min + (max - min) * rand();
  // イラストの絵（顔の丸）を囲む楕円。画像は横長ぎみなので縦を少し短く、跳ねる分のすき間を足す
  const ax = ART_RATIO / 2 + 0.03;
  const ay = (ART_RATIO * 0.92) / 2 + 0.03;
  const sector = 360 / count;
  const start = between(0, sector) + (count === 4 ? 0 : -90);
  const placed: DecoPlacement[] = [];

  for (let i = 0; i < count; i++) {
    let best: (DecoPlacement & { room: number }) | undefined;
    for (let attempt = 0; attempt < 40; attempt++) {
      // 区画の中で角度をずらす（区画の端には寄せすぎない）
      const deg = start + i * sector + between(-sector * 0.3, sector * 0.3);
      const rad = (deg * Math.PI) / 180;
      const dx = Math.cos(rad);
      const dy = Math.sin(rad);
      const size = Math.round(between(24, 36));
      const half = size / 2 / stagePx;
      const inner = 1 / Math.sqrt((dx / ax) ** 2 + (dy / ay) ** 2) + half * 1.15;
      // 傾けると外接の四角が広がるので、舞台の端からは少し多めに離す
      const edge = 0.5 - (size * 0.62) / stagePx;
      const outer = Math.min(
        edge / Math.max(Math.abs(dx), 1e-6),
        edge / Math.max(Math.abs(dy), 1e-6),
      );
      let room = outer - inner;
      const t = inner + Math.max(room, 0) * between(0.25, 0.75);
      const x = 0.5 + dx * t;
      const y = 0.5 + dy * t;
      // ほかの形と離す
      for (const p of placed) {
        const gap = Math.hypot(p.x - x, p.y - y) - (p.size + size) / 2 / stagePx;
        room = Math.min(room, gap - 0.03);
      }
      const candidate = {
        x,
        y,
        size,
        rotate: Math.round(between(-25, 25)),
        shape: (i % 2) as 0 | 1,
        room,
      };
      if (!best || candidate.room > best.room) best = candidate;
      if (room >= 0) break;
    }
    if (best) {
      const { room: _room, ...p } = best;
      placed.push(p);
    }
  }
  return placed;
}
