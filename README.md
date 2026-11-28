# ぼくらのサバイバル生活 公式サイト

3兄弟ユニット「おじパンミュージック」（しょうき・強めのおじさん・パンっす）が運営するマインクラフトコミュニティ「ぼくらのサバイバル生活」の公式サイトです。

- 公開URL: https://bokusaba.ojipan.workers.dev

いま遊べるワールド、参加方法、イベント、お知らせ、メンバーの配信と動画をまとめています。

## 使っている技術

- [Astro](https://astro.build/) 7: サイト本体（すべて静的な HTML として出力）
- TypeScript: 型チェック付きで書いています
- [Tailwind CSS](https://tailwindcss.com/) v4: スタイル（色や影はデザイントークンの CSS 変数）
- Astro Content Collections: ワールド・イベント・お知らせ・メンバーなどを Markdown / YAML で管理
- [Sveltia CMS](https://sveltiacms.app/): ブラウザから更新できる管理画面（`/admin`）
- Cloudflare Workers（Static Assets）: サイトの配信
- Cloudflare Workers + KV（Cron）: 配信予定・配信中の情報を 5 分おきに更新する Worker
- GitHub Actions: ビルドとデプロイ
- YouTube の RSS: 新着動画の取得（ビルド時）
- [Biome](https://biomejs.dev/): リントと整形

## 手元で動かす

Node.js 22.23.4 以上が必要です。

```sh
npm install        # 依存パッケージのインストール
npm run dev        # 開発サーバー（http://localhost:4321）
npm run build      # 本番用のビルド（dist/ に出力）
npm run preview    # ビルドした内容をローカルで確認
```

確認用のコマンド:

```sh
npm run check      # 型チェック
npm run lint       # リントと整形のチェック
```

## 更新の流れ

1. 管理画面（`/admin`）で、ワールド・イベント・お知らせなどを編集して保存する
2. 保存した内容が `main` ブランチにコミットされる
3. GitHub Actions がサイトをビルドし、Cloudflare にデプロイする（1〜2 分で反映）

このほか、毎日 03:00（日本時間）にも自動で再ビルドします。YouTube の新着動画や、「公開中」「終了」などの表示はこのとき最新になります。

## フォルダの構成

```
src/
  content/      サイトの中身（worlds / events / news / members / streams / settings.yaml）
  assets/       ロゴ・キャラクター・ワールドの画像
  components/   ボタンやカードなどの部品
  layouts/      ページ共通の枠（ヘッダー・フッター）
  pages/        各ページ
  lib/          公開中・終了の判定、YouTube の取得などの処理
  styles/       デザイントークンと共通のスタイル
  fonts/        見出し・ラベル用のフォント（ライセンス文つき）
public/
  admin/        管理画面（Sveltia CMS）の設定
workers/
  live/         配信予定・配信中を調べる Worker
.github/workflows/  ビルドとデプロイの設定
```

## 権利について

ロゴ、キャラクター、ワールドの画像やスクリーンショット、サイト内の文章の権利は、おじパンミュージックにあります。これらはソースコードとは別のものです。リポジトリが公開されていても、無断での利用・転載・改変はできません。

サイトで使っているフォント（Dela Gothic One、Zen Kaku Gothic New、DotGothic16）の原本は [SIL Open Font License 1.1](https://openfontlicense.org/) で公開されています。見出しとラベルのフォント（Dela Gothic One、DotGothic16）は、`src/fonts/` に原本とライセンス文を置き、サイトで使う文字だけを抜き出して配信しています。

Minecraft は Mojang Studios の商標です。このサイトは Mojang / Microsoft とは関係ありません。
