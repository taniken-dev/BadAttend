<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Supabase SQL / migrations

SQL・マイグレーションファイルはこのリポジトリに置かない。

- 新しいマイグレーション/修正SQLを作成するときは、必ず `../BadAttend-db`（`c:\Users\kenta\project\BadAttend-db`、別リポジトリ）のルート直下に作成する。このリポジトリの `supabase/` 配下には作らない（`.gitignore`で除外済み）。
- `../BadAttend-db` が存在しない場合はユーザーに確認する。
- コミット・プッシュはスキルが両リポジトリ（BadAttend / BadAttend-db）を処理する。`/commit` は目的ごとに分けてコミットだけ行い、`/push` はテスト・ビルドを確認してから作業ブランチをプッシュする。`/commitpush` は両方を続けて行う。

# Issue に着手するとき

- 作成から1日以上たった Issue に着手するときは、その間にコードと DB が変わっている前提で、先に現状を調べる。
  1. 本文とコメントをすべて読む（途中経過のコメントがあればそれも）
  2. 今のコードと本番の DB（読み取りだけ）を調べ、本文のどこが古いか・今の仕組みでどう作るかをまとめる
  3. その結果と着手の計画を、その Issue にコメントしてから始める
- 最後に現状を調べたコメントから1日以上たって作業を再開するときも、同じように調べ直す。
- 細かい不具合は、別の Issue を作らずに #64（細かい不具合のまとめ）の項目に足す。
