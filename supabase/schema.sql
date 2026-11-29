-- MHO Wishlist 用の Supabase テーブル
-- 使い方: Supabase プロジェクトの SQL Editor でこのファイルの内容を実行する
-- データはログイン中のユーザーごとに mho_data の1行にまとめて保存する
-- （キーはユーザーのID。装備・素材・セットを JSON で保持）
-- すでにテーブルがある場合も、そのまま実行できる（古いポリシーを置き換える）

create table if not exists public.mho_data (
  key text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.mho_data enable row level security;

-- ログイン中のユーザーだけが、自分のIDをキーにした行を操作できる。
-- 以前の「personal use only」ポリシー（誰でも読み書き可）からの置き換え。
-- 注意: 以前の key='main' の行は、このポリシーでは読めなくなる。
-- 移行するときは、PC（データのある端末）でログインして「☁ 保存」を押し、
-- 自分のIDの行に保存し直すこと。
drop policy if exists "personal use only" on public.mho_data;
create policy "自分のデータだけ操作できる" on public.mho_data
  for all using (key = auth.uid()::text) with check (key = auth.uid()::text);

-- アプリ（anon / authenticated ロール）に読み書き権限を付与する。
-- これがないとキーが正しくても 401 Unauthorized になる。
grant select, insert, update, delete on table public.mho_data to anon, authenticated;
