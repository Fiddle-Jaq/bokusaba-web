/** robots.txt。管理画面と部品の見本を除外し、公開先の URL があればサイトマップの場所を書く。 */
import type { APIRoute } from "astro";

export const GET: APIRoute = ({ site }) => {
  const lines = ["User-agent: *", "Disallow: /admin/", "Disallow: /styleguide/"];
  if (site) lines.push("", `Sitemap: ${new URL("/sitemap.xml", site).href}`);
  return new Response(`${lines.join("\n")}\n`, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
};
