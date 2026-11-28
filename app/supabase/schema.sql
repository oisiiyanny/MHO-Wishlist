-- MHO Wishlist 用の Supabase テーブル
-- 使い方: Supabase プロジェクトの SQL Editor でこのファイルの内容を実行する
-- データは key='main' の1行にまとめて保存する（装備・素材・セットを JSON で保持）

create table if not exists public.mho_data (
  key text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.mho_data enable row level security;

-- 個人利用（利用者は開発者本人だけ）を前提にしたポリシー。
-- 他の人にも公開する場合は、このポリシーを削除して Supabase Auth での
-- ログイン制限に置き換えること。
create policy "personal use only" on public.mho_data
  for all using (true) with check (true);

-- アプリ（anon / authenticated ロール）に読み書き権限を付与する。
-- これがないとキーが正しくても 401 Unauthorized になる。
grant select, insert, update, delete on table public.mho_data to anon, authenticated;
