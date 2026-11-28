/**
 * サイトマップ。トップ・下層ページと、ワールド・イベント・お知らせの詳細ページ。
 * 公開先の URL（astro.config の site）が未設定のときは、中身の空のサイトマップを出す。
 */

import { getCollection } from "astro:content";
import type { APIRoute } from "astro";

const STATIC_PAGES = ["/", "/join/", "/worlds/", "/events/", "/news/", "/videos/", "/members/"];

export const GET: APIRoute = async ({ site }) => {
  const paths: { path: string; lastmod?: Date }[] = STATIC_PAGES.map((path) => ({ path }));
  for (const w of await getCollection("worlds")) paths.push({ path: `/worlds/${w.id}/` });
  for (const e of await getCollection("events")) paths.push({ path: `/events/${e.id}/` });
  for (const n of await getCollection("news")) {
    paths.push({ path: `/news/${n.id}/`, lastmod: n.data.date });
  }

  const urls = site
    ? paths.map(({ path, lastmod }) => {
        const loc = new URL(path, site).href;
        const mod = lastmod ? `<lastmod>${lastmod.toISOString().slice(0, 10)}</lastmod>` : "";
        return `  <url><loc>${loc}</loc>${mod}</url>`;
      })
    : [];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8" } });
};
