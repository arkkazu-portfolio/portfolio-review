# INTENT, IN MOTION. — 新井一充のポートフォリオ

Web実装・WordPress構築を担当している新井一充のポートフォリオサイトです。

- 公開サイト：https://profile.cut-salon.jp/
- 内容：制作実績、触って確かめる実装デモ（画面幅・文章量の変化に合わせて同じHTMLが姿を変えるデモと、スクロールに連動する映像）、制作の進め方、プロフィール

## 使用技術

- Next.js 16（App Router、`output: 'export'` による静的書き出し）
- React 19 / TypeScript
- GSAP（ScrollTrigger）による演出
- CSS（`@layer` による層分け、BEM のクラス命名）
- `next/font/local` によるフォントの読み込み（日本語は必要な文字だけに絞ったサブセット）
- Vercel で配信

## ディレクトリ構成

```
src/
  app/          ページ（layout.tsx・page.tsx・not-found.tsx）と全体のCSS（globals.css）
  components/   ヘッダー、Hero、実装デモ（Playground・MotionFilm）、動きの設定（MotionProvider）など
  lib/          GSAP の初期化
  assets/       フォントと実績のサムネイル画像
public/         映像・字幕・OGP画像・フォントのライセンス
scripts/        ビルド後のCSP追加、確認用サーバー、表示とHTMLの検査
```

## 開発

Node.js 22 以上を前提にしています。

```bash
npm ci
npm run dev            # 開発サーバー（http://localhost:3000/）
npm run build          # 本番用ビルド（out/ に書き出し、各HTMLにCSPを追加）
npm run preview        # out/ を vercel.json と同じヘッダー・転送で配信（http://127.0.0.1:3000/）
```

### 検査

```bash
npm run typecheck      # 型チェック（next typegen で型定義を生成してから tsc）
npm run lint           # ESLint（eslint-config-next）
npm run format:check   # Prettier の書式チェック（整形は npm run format）
npm run verify:markup  # ビルド後のHTMLを Nu HTML Checker で検査
npm run verify:browser # npm run preview の起動中に、Playwright で表示・操作・アクセシビリティを確認
```

`verify:browser` はシステムの Chrome を使う場合、環境変数 `CHROME_PATH` にパスを指定します。結果は `test-results/` に保存されます。

`coding:gate` と `report:check` は、作者のローカル環境で使っている品質確認の手順を呼び出すスクリプトです。手順の本体（`MyBrain/`）は非公開のため、このリポジトリには含まれていません。

## 実装で配慮したこと

- **アクセシビリティ**：スキップリンク、キーボードでのメニュー開閉と `Escape` での終了、`aria-expanded`・`aria-pressed` による状態の伝達、`role="status"` による通知、文字200%・文字間隔の変更への対応。
- **動きへの配慮**：OS の「視差効果を減らす」設定に従い、画面上のボタンでも動きを止められます（設定はブラウザに保存）。
- **表示速度**：フォントのサブセット化、映像は画面に近づいてから読み込み、データ節約の設定では静止画を表示。
- **セキュリティ**：ビルド後にインラインスクリプトのハッシュだけを許可する Content-Security-Policy を各HTMLへ追加し（`scripts/add-csp.mjs`）、`vercel.json` で埋め込みを禁止する CSP（`frame-ancestors`）や `X-Frame-Options` などのヘッダーを付けています。

## 制作について

Orca で Codex・Claude などのAIエージェントを活用しています。変更範囲と検証項目を明確にしたうえで、実装後の表示・操作の確認を重ねて制作しています。

## ライセンス

フォントのライセンスは `public/*-license.txt` にあります。サイトの文章・画像・映像は無断で転載できません。
