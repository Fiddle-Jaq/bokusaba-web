// @ts-check
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, fontProviders } from "astro/config";

// https://astro.build/config
export default defineConfig({
  // 公開先の URL（例 https://bokusaba.<アカウント>.workers.dev）。GitHub Actions の変数 SITE_URL から渡す。
  // 未設定のときは canonical・OGP の絶対 URL・サイトマップを出さない
  site: process.env.SITE_URL || undefined,
  output: "static",
  vite: {
    plugins: [tailwindcss()],
  },
  fonts: [
    {
      provider: fontProviders.google(),
      name: "Dela Gothic One",
      cssVariable: "--font-dela",
      weights: [400],
      subsets: ["japanese", "latin"],
      fallbacks: ["Hiragino Sans", "Yu Gothic", "sans-serif"],
    },
    {
      provider: fontProviders.google(),
      name: "Zen Kaku Gothic New",
      cssVariable: "--font-zen",
      weights: [400, 500, 700],
      subsets: ["japanese", "latin"],
      fallbacks: ["Hiragino Sans", "Yu Gothic", "Meiryo", "sans-serif"],
    },
    {
      provider: fontProviders.google(),
      name: "DotGothic16",
      cssVariable: "--font-dot",
      weights: [400],
      subsets: ["japanese", "latin"],
      // 代替は global.css の --font-pixel で Zen Kaku Gothic New → monospace の順につなぐ
      fallbacks: [],
    },
  ],
});
