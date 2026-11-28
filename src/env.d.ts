interface ImportMetaEnv {
  /** 配信 Worker（workers/live）の JSON の URL。未設定なら配信欄は手動の告知だけを出す */
  readonly PUBLIC_LIVE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
