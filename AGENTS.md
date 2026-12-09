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

- ラベル「要再調査」が付いた Issue は、書いた後でコードと DB が大きく変わっている。着手する前に必ず次を行う。
  1. 本文と、コメントの「途中経過」を読む
  2. 今のコードと本番の DB（読み取りだけ）を調べ、本文のどこが古いか・今の仕組みでどう作るかをまとめる
  3. その結果と着手の計画を、その Issue にコメントしてから始める
  4. 調べ終えたら、ラベル「要再調査」を外す
- 細かい不具合は、別の Issue を作らずに #64（細かい不具合のまとめ）の項目に足す。
