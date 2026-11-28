/**
 * 見出し（Dela Gothic One）とラベル（DotGothic16）の書体を、サイトで使っている文字だけに絞って自前で配信する。
 *
 * ビルドの最後（astro:build:done）に次のことをする:
 * 1. 書き出した全ページの CSS から、font-family にその書体を指定しているセレクターを集める
 * 2. 全ページの HTML でそのセレクターに当たる要素の文字を集める（＋CSS の content、ブラウザ側 JS の文字列）
 * 3. 英数字・記号（ASCII）・ひらがな・カタカナを常に足し、原本の TTF（src/fonts/）から woff2 を作る
 * 4. 各ページの <head> に @font-face（unicode-range つき）と preload を入れる
 *
 * 書体の指定は global.css で「サブセット → Fonts API の書体 → 代替書体」の順にしてある。
 * サブセットにない文字（配信タイトルなど、表示時に JS が入れる文字）は Fonts API の書体で表示され、
 * そのときだけ該当する分割ファイルが読み込まれる。開発サーバー（astro dev）ではサブセットを作らない。
 */
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { selectAll } from "css-select";
import type { AnyNode, Element } from "domhandler";
import { textContent } from "domutils";
import * as fontkit from "fontkit";
import { parseDocument } from "htmlparser2";
import postcss, { type Root } from "postcss";
import subsetFont from "subset-font";

interface FontSpec {
  /** global.css の書体指定の先頭に書いた名前 */
  family: string;
  /** 原本（リポジトリに置いた TTF。プロジェクト直下からのパス） */
  source: string;
  /** 書き出すファイル名の頭 */
  name: string;
  /** font-family の値がこの書体を指しているか */
  matches: RegExp;
}

const FONTS: FontSpec[] = [
  {
    family: "Dela Gothic One Subset",
    source: "src/fonts/DelaGothicOne-Regular.ttf",
    name: "dela-gothic-one",
    matches: /--font-display\b|--font-dela\b|Dela Gothic One/,
  },
  {
    family: "DotGothic16 Subset",
    source: "src/fonts/DotGothic16-Regular.ttf",
    name: "dotgothic16",
    matches: /--font-pixel\b|--font-dot\b|DotGothic16/,
  },
];

/** 使っていなくても必ず入れる文字: ASCII の表示できる文字、ひらがな、カタカナ */
const ALWAYS: [number, number][] = [
  [0x20, 0x7e],
  [0x3041, 0x309f],
  [0x30a0, 0x30ff],
];

/** 状態でしか当たらない疑似クラスと疑似要素は外して、要素そのものに当てる */
const PSEUDO_ELEMENT =
  /::?(?:before|after|marker|placeholder|selection|first-letter|first-line|backdrop|file-selector-button|-webkit-[\w-]+|-moz-[\w-]+)/g;
const STATE_PSEUDO =
  /:(?:hover|focus-visible|focus-within|focus|active|visited|link|target|checked|disabled|enabled|placeholder-shown)(?![\w-])/g;

async function listFiles(dir: string, ext: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true, recursive: true })) {
    if (entry.isFile() && entry.name.endsWith(ext))
      out.push(path.join(entry.parentPath, entry.name));
  }
  return out;
}

/** CSS の文字列（"…"）から中身を取り出す。\2192 のようなエスケープも戻す */
function cssStrings(value: string): string {
  let text = "";
  for (const m of value.matchAll(/"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'/g)) {
    text += (m[1] ?? m[2] ?? "").replace(/\\([0-9a-fA-F]{1,6})\s?|\\(.)/g, (_, hex, ch) =>
      hex ? String.fromCodePoint(Number.parseInt(hex, 16)) : ch,
    );
  }
  return text;
}

/** JS の中の ASCII 以外の文字（\uXXXX のエスケープも戻す） */
function jsChars(code: string): string {
  const decoded = code
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, h) => String.fromCodePoint(Number.parseInt(h, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(Number.parseInt(h, 16)));
  return [...decoded].filter((c) => (c.codePointAt(0) ?? 0) > 0x7f).join("");
}

/** セレクターを、要素を探せる形にする（:hover や ::before を外す） */
function toElementSelector(selector: string): string | null {
  const s = selector.replace(PSEUDO_ELEMENT, "").replace(STATE_PSEUDO, "").trim();
  if (!s || /[>+~]$/.test(s)) return null;
  return s;
}

/** 連続するコードポイントをまとめて unicode-range の形にする */
function unicodeRange(codePoints: number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < codePoints.length; i++) {
    const start = codePoints[i];
    let end = start;
    while (codePoints[i + 1] === end + 1) end = codePoints[++i];
    const hex = (n: number) => n.toString(16).toUpperCase();
    parts.push(start === end ? `U+${hex(start)}` : `U+${hex(start)}-${hex(end)}`);
  }
  return parts.join(",");
}

export default function subsetFonts(): AstroIntegration {
  let root = "";
  let base = "/";
  return {
    name: "bokusaba:subset-fonts",
    hooks: {
      "astro:config:done": ({ config }) => {
        root = fileURLToPath(config.root);
        base = config.base.endsWith("/") ? config.base : `${config.base}/`;
      },
      "astro:build:done": async ({ dir, logger }) => {
        const outDir = fileURLToPath(dir);
        const htmlFiles = (await listFiles(outDir, ".html")).filter(
          (f) => !path.relative(outDir, f).startsWith(`admin${path.sep}`),
        );

        // 1. CSS（外部ファイルとページ内の <style>）を読み、書体ごとのセレクターと content の文字を集める
        const cssCache = new Map<string, Root>();
        const parseCss = (key: string, css: string): Root => {
          let r = cssCache.get(key);
          if (!r) {
            r = postcss.parse(css);
            cssCache.set(key, r);
          }
          return r;
        };
        let extra = "";
        for (const js of await listFiles(path.join(outDir, "_astro"), ".js")) {
          extra += jsChars(await readFile(js, "utf8"));
        }

        const texts = new Map<FontSpec, string[]>(FONTS.map((f) => [f, []]));
        const failed = new Set<string>();

        for (const file of htmlFiles) {
          const html = await readFile(file, "utf8");
          const doc = parseDocument(html);
          const sheets: Root[] = [];
          for (const style of selectAll<AnyNode, Element>("style", doc)) {
            const css = textContent(style);
            sheets.push(parseCss(`inline:${createHash("sha1").update(css).digest("hex")}`, css));
          }
          for (const link of selectAll<AnyNode, Element>('link[rel="stylesheet"]', doc)) {
            const href = link.attribs.href;
            if (!href?.startsWith("/")) continue;
            const cssPath = path.join(outDir, href.slice(base.length - 1));
            sheets.push(parseCss(cssPath, await readFile(cssPath, "utf8")));
          }

          const selectors = new Map<FontSpec, Set<string>>(FONTS.map((f) => [f, new Set()]));
          for (const sheet of sheets) {
            sheet.walkRules((rule) => {
              if (
                rule.parent?.type === "atrule" &&
                /keyframes$/i.test((rule.parent as postcss.AtRule).name)
              )
                return;
              for (const node of rule.nodes) {
                if (node.type !== "decl") continue;
                if (node.prop === "content") extra += cssStrings(node.value);
                if (node.prop !== "font-family" && node.prop !== "font") continue;
                for (const font of FONTS) {
                  if (font.matches.test(node.value)) {
                    for (const s of rule.selectors) selectors.get(font)?.add(s);
                  }
                }
              }
            });
          }

          // 2. そのセレクターに当たる要素の文字（子孫の文字も含む）
          for (const font of FONTS) {
            const bucket = texts.get(font) as string[];
            for (const raw of selectors.get(font) ?? []) {
              const sel = toElementSelector(raw);
              if (!sel) continue;
              try {
                for (const el of selectAll<AnyNode, Element>(sel, doc))
                  bucket.push(textContent(el));
              } catch {
                failed.add(raw);
              }
            }
          }
        }
        if (failed.size > 0) {
          logger.warn(
            `読めなかったセレクター ${failed.size} 件（その要素の文字は Fonts API の書体で表示されます）: ${[...failed].slice(0, 5).join(" , ")}`,
          );
        }

        // 3. 書体ごとにサブセットを作る
        const subsetDir = path.join(outDir, "_astro", "subset");
        await mkdir(subsetDir, { recursive: true });
        let head = "";
        let faces = "";
        for (const font of FONTS) {
          const source = await readFile(path.join(root, font.source));
          const face = fontkit.create(source);
          const wanted = new Set<number>();
          for (const [a, b] of ALWAYS) for (let cp = a; cp <= b; cp++) wanted.add(cp);
          for (const t of [...(texts.get(font) ?? []), extra]) {
            for (const ch of t) wanted.add(ch.codePointAt(0) as number);
          }
          // 原本に字形がある文字だけ（ない文字は unicode-range から外し、次の書体に任せる）
          const codePoints = [...wanted]
            .filter((cp) => cp >= 0x20 && face.hasGlyphForCodePoint(cp))
            .sort((a, b) => a - b);
          const woff2 = await subsetFont(source, String.fromCodePoint(...codePoints), {
            targetFormat: "woff2",
          });
          const hash = createHash("sha256").update(woff2).digest("hex").slice(0, 10);
          const fileName = `${font.name}.${hash}.woff2`;
          await writeFile(path.join(subsetDir, fileName), woff2);
          const url = `${base}_astro/subset/${fileName}`;
          head += `<link rel="preload" href="${url}" as="font" type="font/woff2" crossorigin>`;
          faces += `@font-face{font-family:"${font.family}";src:url("${url}") format("woff2");font-display:swap;font-weight:400;font-style:normal;unicode-range:${unicodeRange(codePoints)}}`;
          logger.info(
            `${font.family}: ${codePoints.length} 文字 → ${(woff2.length / 1024).toFixed(1)}KB（原本 ${(source.length / 1024).toFixed(0)}KB）`,
          );
        }

        // 4. 全ページの <head> に入れる（文字コード指定の直後。なければ </head> の直前）
        const snippet = `${head}<style>${faces}</style>`;
        for (const file of htmlFiles) {
          const html = await readFile(file, "utf8");
          const next = /<meta charset[^>]*>/i.test(html)
            ? html.replace(/<meta charset[^>]*>/i, (m) => m + snippet)
            : html.replace("</head>", `${snippet}</head>`);
          if (next !== html) await writeFile(file, next);
        }
        logger.info(`${htmlFiles.length} ページに書体の指定を入れました`);
      },
    },
  };
}
