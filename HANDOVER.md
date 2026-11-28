# MHO Wishlist — 開発引継ぎ資料（HANDOVER.md）

最終更新: 2026-11-28
開発パートナー: ショーン・マーフィー（Muse）

## 1. プロジェクト概要

- プロジェクト名: MHO Wishlist
- 目的: モンスターハンターアウトランダーズの装備・素材・ウィッシュリスト管理
- 利用者: 開発者本人専用（個人開発）
- 対応端末: Windows PC・iPhone
- アプリ形式: レスポンシブ Web アプリ（将来的に PWA 化）
- GitHub: https://github.com/oisiiyanny/MHO-Wishlist（Private、main ブランチ）
- デザイン: モンスターハンター風ダークテーマ、ゴールド・アンバー系アクセント

## 2. 開発環境

- OS: Windows、エディタ: Visual Studio Code
- フロントエンド: React 19 + TypeScript 6 + Vite 8、スタイル: CSS
- データ保存: 現在は localStorage（キー: `mho-equipment` / `mho-materials`）
- Node.js v26.13.1、npm 11.20.0、Git 2.47.1.windows.2
- PowerShell では `npm` ではなく `npm.cmd` を使うこと
- 起動: `cd "$HOME\Documents\MHO-Wishlist"` → `npm.cmd run dev` → http://localhost:5173/
- 確認: `npm.cmd run build`、`npm.cmd run lint`
- GitHub 連携: Muse の GitHub App をリポジトリにインストール済み（2026-11-28）。App に権限がないと API は 404 を返すので注意

## 3. 実装済み機能（2026-11-28 にコードで確認済み）

### 装備管理
- 装備の追加・削除（名前・武器種・進捗をフォームで登録）
- 装備名・武器種の編集（各装備行の「✎ 編集」ボタンで名前・武器種を変更、保存・キャンセル付き。2026-11-28 に追加、コミット `52c78b0`）
- 装備名・武器種による検索、未完成・完成の絞り込み
- 進捗率の直接編集（数値入力）
- 必要素材の登録・削除（素材選択 + 必要数）

### 素材管理
- 素材の追加・削除（名前・所持数・必要数）
- 素材名・必要数の編集（各素材行の「✎ 編集」ボタンで名前・必要数を変更、保存・キャンセル付き。2026-11-28 に追加、コミット `52c78b0`）
- 所持数の直接編集
- 素材名による検索、不足中・収集完了の絞り込み

### 素材消費・装備作成
- 必要素材が揃っている場合のみ作成可能（`canCraftEquipment`）
- 作成前の確認ダイアログ、作成時に必要素材を自動消費
- 作成後の進捗を 100% に設定、作成済み装備の再作成防止
- 素材不足・未登録・削除済み素材がある場合は作成不可
- 二重クリックによる二重消費防止（`creatingEquipment`）
- 成功・失敗メッセージ表示

### 装備の作成取り消し
- 作成前の進捗率を `preCraftProgress` に保存
- 作成済み装備のみ取り消しボタンを表示（`canCancelCraft`）
- 取り消し前の確認ダイアログ、消費した素材を返却、作成前の進捗率に復元
- 取り消し後に再作成可能、二重返却防止（`cancellingEquipment`）
- 既存データで作成前の進捗が不明（`preCraftProgress` が undefined）の場合は取り消し不可
- 必要素材が削除されている場合は取り消し不可
- ブラウザで動作確認済み（2026-11-28）: 取り消しボタン表示、素材返却、進捗復元、再作成ボタンの再表示

### 装備図鑑（GameWith 風データベースの第一歩）
- ゲームの装備データを一覧で見られる「装備図鑑」セクション（2026-11-28 に追加、コミット `0f8436a`）
- 収録データ（公開情報から確認した生産素材のみ）: プケプケヘルムⅠ・メイルⅠ・アームⅠ・コイルⅠ・グリーヴⅠ、インゴットメイルⅡ
- 装備名・部位・入手先で検索、頭・胴・腕・腰・脚で絞り込み
- 各装備に「+ ウィッシュリストに追加」ボタン。追加すると装備がウィッシュリストに入り、必要素材がなければ素材管理に所持数 0 で登録される。すでに追加済みの装備は「追加済み」と表示
- データ出典: ゲームウィズ「プケプケ装備の性能と見た目」（https://gamewith.jp/mhoutlanders/584297）と BlueStacks の生産ガイド。文章のコピーではなく生産素材の一覧を自分でまとめたもの

### その他
- localStorage による自動保存、JSON バックアップ・復元（形式 `version: 1`）
- PC 版サイドバー、iPhone 版モバイルナビゲーション、レスポンシブデザイン

## 4. データモデル（`src/App.tsx`）

```ts
type Requirement = { materialId: string; required: number }
type Equipment = { id: string; name: string; type: string; progress: number; icon: string; requirements: Requirement[]; preCraftProgress?: number }
type Material = { id: string; name: string; owned: number; required: number }
```

- 装備と必要素材は `materialId` で紐づく
- サンプルデータ: 装備 3 件（火属性・双剣 85%、水属性・弓 60%、雷属性・太刀 35%）、素材 3 件（竜の上鱗、獄炎石、雷光虫）
- 画面構成は単一ページ: `#home`（ダッシュボード）、`#equipment` と `#materials` は同一ページ内のセクション（別ページではない）

## 5. 将来の予定

- バックエンド: Supabase、データベース: PostgreSQL、認証: Supabase Auth
- 画像保存: Supabase Storage、オフライン保存: IndexedDB、アプリ形式: PWA、公開先: Vercel

## 6. 開発時の重要ルール

- 既存のコードを確認してから変更する。既存機能を勝手に削除・変更しない。必要な部分だけを変更する
- 変更後は `npm.cmd run build` と `npm.cmd run lint` を実行する。エラーが出た場合は原因を調査して修正する
- PC と iPhone の両方を考慮する
- データ構造を変更する場合は既存データとの互換性を確認する。JSON バックアップ・復元との互換性を維持する
- 不明点がある場合は、コードを変更する前に説明する
- 実装後は変更内容・動作確認方法・結果を報告する
- ユーザーはプログラミング初心者: 専門用語は分かりやすく、操作手順は 1〜2 ステップずつ、画面やエラーを送られたら確認してから次に進む。設計の選択肢は基本的に提案どおりで進め、重大な仕様変更や大きなトレードオフがある場合だけ質問する。Mistral Vibe などの AI ツールを使う場合は、その AI に送る具体的な指示文も作成する

## 7. 現在の開発状況（2026-11-28）

- 素材消費機能と装備の作成取り消し機能まで実装済み。build と lint の成功報告あり
- 2026-11-28 に装備の編集フォーム（コミット `52c78b0`）と装備図鑑（コミット `0f8436a`）を追加し、GitHub と同期済み
- ブラウザで確認済み: 作成確認ダイアログ、作成時の素材消費、作成後の進捗 100%、再作成防止、取り消しボタン表示、取り消し時の素材返却、進捗復元、再作成

### 確認済みの注意点
- `vite.config.ts` は `server.allowedHosts: true` を含む（開発用。localtunnel 経由で外部から見るための設定）
- localStorage はブラウザ・アドレスごとに別になる（`localhost` と `127.0.0.1` やトンネル URL ではデータが共有されない）
- `preCraftProgress` は作成時にだけ保存される。作成前の進捗が 0% の装備は、取り消し後の見た目が未作成時と同じになる（データ上は正常）
- ngrok のバイナリはこの PC では実行不可エラーになる。外部公開には `npx.cmd localtunnel --port 5173` を使用
- localStorage のキーは `mho-equipment` / `mho-materials`。コンソールで `Object.keys(localStorage)` や `localStorage.getItem('mho-equipment')` で中身を確認できる

### 未完了・今後の候補
- テストコードなし
- 図鑑の拡充: 素材図鑑・モンスター図鑑、武器の図鑑データ追加
- 次に実装すべき機能は未決定（候補: 装備セット機能、Supabase 移行、PWA 化）
- 方向性: GameWith のように作る。ただし強みはウィッシュリストがあること
