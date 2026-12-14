-- Pi 결제 이용권 + 가입 환영 피팅권
-- 1) 피팅 차감 종류에 welcome(가입 환영), pi_daily(Pi 결제 오늘의 이용권) 추가
-- 2) Pi 결제 기록 테이블 (서버 전용, RLS 켜고 정책 없음 → admin 클라이언트만 접근)
-- 3) fit_status_v2 / reserve_tryon_v2 (기존 함수는 배포 전환 동안 그대로 둠)

alter table public.tryon_charges drop constraint if exists tryon_charges_charge_type_check;
alter table public.tryon_charges add constraint tryon_charges_charge_type_check
  check (charge_type in ('free', 'fit', 'welcome', 'pi_daily'));

create table if not exists public.pi_payments (
  payment_id   text primary key,                 -- Pi payment identifier
  user_id      uuid not null references public.users(id) on delete cascade,
  pi_uid       text not null,
  product      text not null,                    -- 'daily_pass'
  amount       numeric not null,
  tryons       int  not null default 0,          -- 지급할 피팅 횟수
  status       text not null default 'approved' check (status in ('approved', 'completed', 'cancelled')),
  txid         text,
  day          date,                             -- 이용권이 유효한 날 (완료 시점 KST)
  created_at   timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists pi_payments_user_day on public.pi_payments (user_id, day) where status = 'completed';
alter table public.pi_payments enable row level security;

-- 남은 이용권 계산 (공통)
create or replace function public.pass_counts(p_user uuid, p_welcome_count int, p_welcome_days int, p_daily_free int)
returns jsonb
language plpgsql stable
set search_path to ''
as $$
declare
  v_day date := public.kst_today();
  v_created timestamptz;
  v_until timestamptz;
  v_welcome_used int; v_welcome_left int := 0;
  v_pi_total int; v_pi_used int;
  v_free_used int;
begin
  select created_at into v_created from public.users where id = p_user;
  v_until := v_created + make_interval(days => p_welcome_days);
  if v_created is not null and now() < v_until then
    select count(*) into v_welcome_used from public.tryon_charges
     where user_id = p_user and charge_type = 'welcome' and not refunded;
    v_welcome_left := greatest(p_welcome_count - v_welcome_used, 0);
  end if;

  select coalesce(sum(tryons), 0) into v_pi_total from public.pi_payments
   where user_id = p_user and status = 'completed' and day = v_day;
  select count(*) into v_pi_used from public.tryon_charges
   where user_id = p_user and day = v_day and charge_type = 'pi_daily' and not refunded;

  select count(*) into v_free_used from public.tryon_charges
   where user_id = p_user and day = v_day and charge_type = 'free' and not refunded;

  return jsonb_build_object(
    'welcome_left', v_welcome_left,
    'welcome_until', case when v_welcome_left > 0 then v_until else null end,
    'pi_left', greatest(v_pi_total - v_pi_used, 0),
    'pi_bought_today', v_pi_total > 0,
    'daily_free_left', greatest(p_daily_free - v_free_used, 0)
  );
end $$;

create or replace function public.fit_status_v2(
  p_user uuid, p_global_limit int, p_welcome_count int, p_welcome_days int, p_daily_free int)
returns jsonb
language plpgsql stable
set search_path to ''
as $$
declare
  v_day date := public.kst_today(); w public.fit_wallets; v_global int; c jsonb;
begin
  select * into w from public.fit_wallets where user_id = p_user;
  select count(*) into v_global from public.tryon_charges where day = v_day and not refunded;
  c := public.pass_counts(p_user, p_welcome_count, p_welcome_days, p_daily_free);
  return c || jsonb_build_object(
    'balance', coalesce(w.balance, 0),
    'streak', case when w.last_checkin >= v_day - 1 then w.streak else 0 end,
    'checked_in_today', coalesce(w.last_checkin = v_day, false),
    -- 지금 바로 쓸 수 있는 이용권 합계 (환영 + Pi 이용권 + 무료 모드일 때 무료)
    'free_left', (c->>'welcome_left')::int + (c->>'pi_left')::int + (c->>'daily_free_left')::int,
    'global_left', greatest(p_global_limit - v_global, 0),
    'invite_code', w.invite_code
  );
end $$;

-- 차감 순서: 가입 환영 → Pi 오늘의 이용권 → (무료 모드) 무료 → FIT
create or replace function public.reserve_tryon_v2(
  p_user uuid, p_garment uuid, p_use_fit boolean, p_global_limit int, p_fit_cost numeric,
  p_welcome_count int, p_welcome_days int, p_daily_free int)
returns jsonb
language plpgsql
set search_path to ''
as $$
declare
  v_day date := public.kst_today();
  v_global int; v_bal numeric; v_charge text; v_id uuid; c jsonb;
begin
  if not exists (select 1 from public.garments where id = p_garment and user_id = p_user) then
    return jsonb_build_object('ok', false, 'reason', 'garment_not_found');
  end if;

  perform pg_advisory_xact_lock(hashtext('pickfit_tryon_quota'));

  select count(*) into v_global from public.tryon_charges where day = v_day and not refunded;
  if v_global >= p_global_limit then
    return jsonb_build_object('ok', false, 'reason', 'global_limit');
  end if;

  c := public.pass_counts(p_user, p_welcome_count, p_welcome_days, p_daily_free);
  if (c->>'welcome_left')::int > 0 then
    v_charge := 'welcome';
  elsif (c->>'pi_left')::int > 0 then
    v_charge := 'pi_daily';
  elsif (c->>'daily_free_left')::int > 0 then
    v_charge := 'free';
  else
    if not p_use_fit then
      return jsonb_build_object('ok', false, 'reason', 'free_exhausted');
    end if;
    insert into public.fit_wallets (user_id) values (p_user) on conflict do nothing;
    update public.fit_wallets set balance = balance - p_fit_cost, updated_at = now()
     where user_id = p_user and balance >= p_fit_cost
     returning balance into v_bal;
    if not found then
      return jsonb_build_object('ok', false, 'reason', 'insufficient_fit');
    end if;
    v_charge := 'fit';
  end if;

  insert into public.try_ons (user_id, garment_id, status)
  values (p_user, p_garment, 'pending') returning id into v_id;

  insert into public.tryon_charges (user_id, try_on_id, day, charge_type, fit_spent)
  values (p_user, v_id, v_day, v_charge, case when v_charge = 'fit' then p_fit_cost else 0 end);

  if v_charge = 'fit' then
    insert into public.pick_transactions (user_id, type, amount, balance_after, reason, ref_id)
    values (p_user, 'spend', p_fit_cost, v_bal, 'tryon', v_id);
  end if;

  return jsonb_build_object('ok', true, 'try_on_id', v_id, 'charge', v_charge);
end $$;

-- 서버(service_role)만 호출
revoke all on function public.pass_counts(uuid, int, int, int) from public, anon, authenticated;
revoke all on function public.fit_status_v2(uuid, int, int, int, int) from public, anon, authenticated;
revoke all on function public.reserve_tryon_v2(uuid, uuid, boolean, int, numeric, int, int, int) from public, anon, authenticated;
