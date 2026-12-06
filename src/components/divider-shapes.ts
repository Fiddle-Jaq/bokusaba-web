/**
 * 区切り線（Divider）の形。viewBox は 0 0 120 24。
 * blocks の EDGE は段々のふちの線だけ（メンバーの紹介カードの帯の下のふちにも使う）。
 */
export const BLOCKS_EDGE =
  "M0 12 L10 12 L10 4 L20 4 L20 12 L30 12 L30 0 L40 0 L40 8 L50 8 L50 16 L60 16 L60 6 L70 6 L70 12 L80 12 L80 2 L90 2 L90 10 L100 10 L100 16 L110 16 L110 8 L120 8";
/** 段々より下を塗る（Divider の blocks） */
export const BLOCKS_FILL_BELOW = `M0 24 L${BLOCKS_EDGE.slice(1)} L120 24 Z`;
/** 段々より上を塗る（帯の下のふち） */
export const BLOCKS_FILL_ABOVE = `M0 0 L${BLOCKS_EDGE.slice(1)} L120 0 Z`;
export const WAVE_FILL_BELOW = "M0 24 L0 12 Q 15 0 30 12 T 60 12 T 90 12 T 120 12 L120 24 Z";
