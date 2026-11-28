import type { CollectionEntry } from "astro:content";
import type { World } from "../components/NowOpenPanel.astro";
import { jstParts } from "./status";

/** worlds コレクションの1件を NowOpenPanel の world に変換する。season は開始月から作る。 */
export function toPanelWorld(entry: CollectionEntry<"worlds">): World {
  const d = entry.data;
  const { year, month } = jstParts(d.startDate);
  return {
    name: d.title,
    catch: d.catch,
    season: `${year}年${month}月〜 ワールド`,
    start: d.startDate,
    end: d.endDate ?? null,
    logo: d.logo,
    accent: d.accent,
    edition: d.edition,
    version: d.version,
  };
}
