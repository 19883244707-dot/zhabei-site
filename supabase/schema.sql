-- =====================================================================
-- 闸北村公益站 · Supabase 后端结构与权限策略（PostgreSQL）
-- 在 Supabase 控制台 → SQL Editor 中执行一次即可。
-- 说明：
--   · 本站前端以“邮箱 + 密码”作为登录标识；Supabase Auth 原生以邮箱为账号，
--     昵称仅作展示，密码由 Supabase 哈希存储，前端不接触明文密码，也不保存任何服务端密钥。
--   · 所有表开启行级安全（RLS），用户只能读写自己的资料与收藏。
-- =====================================================================

-- 1) 用户资料表（一行对应一个 auth 用户）
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  username    text not null unique,
  nickname    text,
  created_at  timestamptz not null default now()
);
-- 头像（avatar）为站点内置 emoji 选择，存于 Supabase Auth 用户元数据（user_metadata.avatar），
-- 不落在本表；未选择时前端按昵称首字生成徽章。本站不上传、不收集用户图片。

-- 2) 云端收藏表（登录用户的心愿地标，一用户一名单条）
create table if not exists public.favorites (
  id          bigserial primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  created_at  timestamptz not null default now(),
  unique (user_id, name)
);

create index if not exists favorites_user_id_idx on public.favorites(user_id);

-- 3) 开启行级安全
alter table public.profiles  enable row level security;
alter table public.favorites enable row level security;

-- 4) 资料表策略：仅本人可读写自己的资料
drop policy if exists "profiles_select_self" on public.profiles;
create policy "profiles_select_self" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- 5) 收藏表策略：仅本人可读写自己的收藏
drop policy if exists "favorites_select_self" on public.favorites;
create policy "favorites_select_self" on public.favorites
  for select using (auth.uid() = user_id);

drop policy if exists "favorites_insert_self" on public.favorites;
create policy "favorites_insert_self" on public.favorites
  for insert with check (auth.uid() = user_id);

drop policy if exists "favorites_delete_self" on public.favorites;
create policy "favorites_delete_self" on public.favorites
  for delete using (auth.uid() = user_id);

-- 6) 新用户注册后自动写入一条空资料（昵称/账号名由前端在注册时补齐）
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  -- 邮箱账号回传 username/nickname；GitHub 等 OAuth 首次登录回传 user_name(login)/name，据此兜底。
  -- 账号名仍为空时用 gh-<用户 ID 前缀> 占位，避免唯一约束冲突。
  insert into public.profiles (id, username, nickname)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'username',''),
             nullif(new.raw_user_meta_data->>'user_name',''),
             nullif(new.raw_user_meta_data->>'screen_name',''),
             nullif(new.raw_user_meta_data->>'name',''),
             'gh-' || substr(new.id::text, 1, 8)),
    coalesce(nullif(new.raw_user_meta_data->>'nickname',''),
             nullif(new.raw_user_meta_data->>'name',''),
             nullif(new.raw_user_meta_data->>'user_name',''), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 7) 自助注销：已登录用户仅删除自己的账号（SECURITY DEFINER，无需前端服务端密钥）
--   · 函数不接受参数，删除范围限定为 auth.uid() 对应行，客户端无法删除他人账号；
--   · profiles、favorites 均以 auth.users(id) on delete cascade 关联，删账号后自动级联清理；
--   · 仅授予 authenticated 执行，不授予 anon / public；
--   · 在 Supabase 控制台 → SQL Editor 执行一次即可。
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

-- 8) 表级与序列授权
-- 说明：本项目未自动继承 public schema 默认权限，显式补齐表级 GRANT 与 bigserial 序列权限；
--       行级数据仍由上方 RLS 策略限制为“仅本人可读可写”。anon 仅授只读，authenticated 为登录会话角色。
grant usage on schema public to anon, authenticated;

grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;

grant select on public.favorites to anon, authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant usage, select on sequence public.favorites_id_seq to anon, authenticated;

-- 9) 每日打卡表（每日一次，服务端判定是否重复、结算积分与连续天数）
--   · 前端不开放 insert/delete，写入与统计全部经下方 SECURITY DEFINER RPC 完成；
--   · 日期与连续天数由数据库按 Asia/Shanghai 时区计算，前端无法改本地时间刷分；
--   · 唯一约束 (user_id, check_date) 兜底，防止同一日重复打卡。
create table if not exists public.checkins (
  id          bigserial primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  check_date  date not null,
  points      integer not null default 10,
  created_at  timestamptz not null default now(),
  unique (user_id, check_date)
);

create index if not exists checkins_user_id_idx on public.checkins(user_id);

alter table public.checkins enable row level security;

drop policy if exists "checkins_select_self" on public.checkins;
create policy "checkins_select_self" on public.checkins
  for select using (auth.uid() = user_id);

-- 连续打卡天数：以最近一次打卡日期为锚点，向前逐日连续计数（今天未打也不断在昨天）
-- 返回字段：checked_today 今日是否已打、points 本次得分、total 累计积分、streak 连续天数、total_days 累计打卡天数
create or replace function public.check_in_today()
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'Asia/Shanghai')::date;
  rec record;
  total int; streak int; days int; today_points int; checked bool;
begin
  if uid is null then raise exception 'not authenticated'; end if;

  select points into today_points from public.checkins
    where user_id = uid and check_date = today;
  if found then
    checked := true;
  else
    insert into public.checkins (user_id, check_date, points)
    values (uid, today, 10)
    returning points into today_points;
    checked := true;
  end if;

  select coalesce(sum(points), 0), count(*) into total, days from public.checkins where user_id = uid;

  with ordered as (
    select check_date, row_number() over (order by check_date desc) rn
    from public.checkins where user_id = uid
  ),
  latest as (select max(check_date) mx from ordered)
  select count(*) into streak from ordered, latest
    where check_date = latest.mx - (ordered.rn::integer - 1);

  return jsonb_build_object(
    'checked_today', checked,
    'points', today_points,
    'total', total,
    'streak', streak,
    'total_days', days
  );
end;
$$;

-- 只读查询当前打卡与积分状态（打开个人中心时调用）
create or replace function public.get_checkin_status()
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'Asia/Shanghai')::date;
  total int; streak int; days int; checked bool;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  select exists(select 1 from public.checkins where user_id = uid and check_date = today) into checked;
  select coalesce(sum(points), 0), count(*) into total, days from public.checkins where user_id = uid;
  with ordered as (
    select check_date, row_number() over (order by check_date desc) rn
    from public.checkins where user_id = uid
  ),
  latest as (select max(check_date) mx from ordered)
  select count(*) into streak from ordered, latest
    where check_date = latest.mx - (ordered.rn::integer - 1);
  return jsonb_build_object('checked_today', checked, 'total', total, 'streak', streak, 'total_days', days);
end;
$$;

revoke all on function public.check_in_today() from public, anon;
revoke all on function public.get_checkin_status() from public, anon;
grant execute on function public.check_in_today() to authenticated;
grant execute on function public.get_checkin_status() to authenticated;

grant select on public.checkins to anon, authenticated;
grant usage, select on sequence public.checkins_id_seq to anon, authenticated;

-- =====================================================================
-- 控制台额外配置（无需 SQL，在 Auth 设置页操作）：
--   · 关闭 “Confirm email / 邮箱确认”：允许注册后直接登录，无需点击邮件链接。
--   · 在 Authentication → URL Configuration 中把本站域名加入 Site URL / Redirect URLs。
-- =====================================================================
