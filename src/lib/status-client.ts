/**
 * ブラウザで、表示した時点の日時から状態と「あと○日」を出し直す。
 * ビルド時に判定した HTML をそのまま使い、日付が変わっていたときだけ見た目を切り替える。
 *
 * - [data-status-root] に data-start / data-end（ISO 文字列。end は空なら無期限）
 * - その中の [data-when="open soon"] は、状態が含まれるときだけ表示
 * - [data-countdown-to] の中の [data-countdown-num] を残り日数に更新
 */
import { daysUntil, getStatus } from "./status";

export function refreshStatuses(root: ParentNode = document): void {
  for (const el of root.querySelectorAll<HTMLElement>("[data-status-root]")) {
    const start = el.dataset.start;
    if (!start) continue;
    const status = getStatus(start, el.dataset.end || null);
    el.dataset.status = status;
    for (const part of el.querySelectorAll<HTMLElement>("[data-when]")) {
      if (part.closest("[data-status-root]") !== el) continue;
      part.hidden = !(part.dataset.when ?? "").split(" ").includes(status);
    }
  }
  for (const cd of root.querySelectorAll<HTMLElement>("[data-countdown-to]")) {
    const num = cd.querySelector("[data-countdown-num]");
    if (num && cd.dataset.countdownTo) num.textContent = String(daysUntil(cd.dataset.countdownTo));
  }
}
