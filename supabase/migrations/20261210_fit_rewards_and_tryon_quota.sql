-- PICK FIT: FIT 보상 + 피팅 횟수 제한 (2026-12-10)
-- Supabase Dashboard → SQL Editor 에 붙여넣고 Run

-- 기존 버그: cleanup이 쓰는 'expired' 상태 허용
alter table public.try_ons drop constraint if exists try_ons_status_check;
alter table public.try_ons add constraint try_ons_status_check
  check (status in ('pending','processing','done','failed','expired'));

-- 피팅 기록은 서버 함수(reserve_tryon)로만 생성 → 사용자 직접 생성 권한 제거
drop policy if exists "본인 피팅 생성" on public.try_ons;

-- FIT 지갑 (잔액·연속 출석) — 사용자는 조회만 가능
create table public.fit_wallets (
  user_id      uuid primary key references public.users(id) on delete cascade,
  balance      numeric(10,1) not null default 0 check (balance >= 0),
  streak       int  not null default 0,
  last_checkin date,
  invite_code  text unique default substr(replace(gen_random_uuid()::text,'-',''),1,8),
  updated_at   timestamptz not null default now()
);
alter table public.fit_wallets enable row level security;
create policy "본인 지갑 조회" on public.fit_wallets for select using (auth.uid() = user_id);

-- 출석 기록 (KST 날짜 기준, 하루 1회)
create table public.attendance (
  user_id    uuid not null references public.users(id) on delete cascade,
  day        date not null,
  streak     int  not null,
  reward     numeric(10,1) not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.attendance enable row level security;
create policy "본인 출석 조회" on public.attendance for select using (auth.uid() = user_id);

-- 피팅 차감 기록 (피팅 기록을 지워도 사용 횟수는 유지)
create table public.tryon_charges (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users(id) on delete cascade,
  try_on_id   uuid unique references public.try_ons(id) on delete set null,
  day         date not null,
  charge_type text not null check (charge_type in ('free','fit')),
  fit_spent   numeric(10,1) not null default 0,
  refunded    boolean not null default false,
  created_at  timestamptz not null default now()
);
create index tryon_charges_day_idx on public.tryon_charges (day) where not refunded;
create index tryon_charges_user_day_idx on public.tryon_charges (user_id, day);
alter table public.tryon_charges enable row level security;
create policy "본인 차감 조회" on public.tryon_charges for select using (auth.uid() = user_id);

-- FIT 거래 내역: 사유·참조 ID 추가, 소수(0.5) 지원
alter table public.pick_transactions
  add column reason text,
  add column ref_id uuid;
alter table public.pick_transactions alter column amount type numeric(10,1);
alter table public.pick_transactions alter column balance_after type numeric(10,1);

create or replace function public.kst_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Seoul')::date
$$;

-- 피팅 예약: 전체 한도 → 무료 횟수 → (동의 시) FIT 차감 → 피팅 기록 생성
create or replace function public.reserve_tryon(
  p_user uuid, p_garment uuid, p_use_fit boolean,
  p_free_limit int, p_global_limit int, p_fit_cost numeric
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_day date := public.kst_today();
  v_global int; v_free int; v_bal numeric; v_charge text; v_id uuid;
begin
  if not exists (select 1 from public.garments where id = p_garment and user_id = p_user) then
    return jsonb_build_object('ok', false, 'reason', 'garment_not_found');
  end if;

  perform pg_advisory_xact_lock(hashtext('pickfit_tryon_quota'));

  select count(*) into v_global from public.tryon_charges where day = v_day and not refunded;
  if v_global >= p_global_limit then
    return jsonb_build_object('ok', false, 'reason', 'global_limit');
  end if;

  select count(*) into v_free from public.tryon_charges
   where user_id = p_user and day = v_day and charge_type = 'free' and not refunded;

  if v_free < p_free_limit then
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

-- 피팅 실패 처리 + 환불 (무료 횟수 복구 / FIT 반환), 중복 환불 방지
create or replace function public.fail_tryon(p_user uuid, p_try_on uuid)
returns void
language plpgsql set search_path = '' as $$
declare v_charge public.tryon_charges; v_bal numeric;
begin
  update public.try_ons set status = 'failed'
   where id = p_try_on and user_id = p_user and status in ('pending','processing');

  update public.tryon_charges set refunded = true
   where try_on_id = p_try_on and user_id = p_user and not refunded
   returning * into v_charge;
  if not found then return; end if;

  if v_charge.charge_type = 'fit' and v_charge.fit_spent > 0 then
    update public.fit_wallets set balance = balance + v_charge.fit_spent, updated_at = now()
     where user_id = p_user returning balance into v_bal;
    insert into public.pick_transactions (user_id, type, amount, balance_after, reason, ref_id)
    values (p_user, 'refund', v_charge.fit_spent, v_bal, 'tryon_failed', p_try_on);
  end if;
end $$;

-- 출석 체크: 매일 기본 보상 + 7일/14일 연속 보너스, 14일 후 1일부터 다시
create or replace function public.check_in(
  p_user uuid, p_daily numeric, p_bonus7 numeric, p_bonus14 numeric
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_day date := public.kst_today();
  w public.fit_wallets; v_streak int; v_bonus numeric := 0; v_bal numeric;
begin
  insert into public.fit_wallets (user_id) values (p_user) on conflict do nothing;
  select * into w from public.fit_wallets where user_id = p_user for update;

  if w.last_checkin = v_day then
    return jsonb_build_object('ok', false, 'reason', 'already', 'streak', w.streak, 'balance', w.balance);
  end if;

  v_streak := case when w.last_checkin = v_day - 1 then w.streak + 1 else 1 end;
  if v_streak > 14 then v_streak := 1; end if;
  if v_streak = 7 then v_bonus := p_bonus7; elsif v_streak = 14 then v_bonus := p_bonus14; end if;

  update public.fit_wallets
     set balance = balance + p_daily + v_bonus, streak = v_streak, last_checkin = v_day, updated_at = now()
   where user_id = p_user returning balance into v_bal;

  insert into public.attendance (user_id, day, streak, reward) values (p_user, v_day, v_streak, p_daily + v_bonus);

  insert into public.pick_transactions (user_id, type, amount, balance_after, reason)
  values (p_user, 'earn', p_daily, v_bal - v_bonus, 'checkin');
  if v_bonus > 0 then
    insert into public.pick_transactions (user_id, type, amount, balance_after, reason)
    values (p_user, 'earn', v_bonus, v_bal, 'streak_' || v_streak);
  end if;

  return jsonb_build_object('ok', true, 'streak', v_streak, 'daily', p_daily, 'bonus', v_bonus, 'balance', v_bal);
end $$;

-- 화면 표시용 현황
create or replace function public.fit_status(p_user uuid, p_free_limit int, p_global_limit int)
returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  v_day date := public.kst_today(); w public.fit_wallets; v_free int; v_global int;
begin
  select * into w from public.fit_wallets where user_id = p_user;
  select count(*) into v_free from public.tryon_charges
   where user_id = p_user and day = v_day and charge_type = 'free' and not refunded;
  select count(*) into v_global from public.tryon_charges where day = v_day and not refunded;
  return jsonb_build_object(
    'balance', coalesce(w.balance, 0),
    'streak', case when w.last_checkin >= v_day - 1 then w.streak else 0 end,
    'checked_in_today', coalesce(w.last_checkin = v_day, false),
    'free_left', greatest(p_free_limit - v_free, 0),
    'global_left', greatest(p_global_limit - v_global, 0),
    'invite_code', w.invite_code
  );
end $$;

-- 함수는 서버(service_role)에서만 호출
revoke all on function public.reserve_tryon(uuid,uuid,boolean,int,int,numeric) from public, anon, authenticated;
revoke all on function public.fail_tryon(uuid,uuid) from public, anon, authenticated;
revoke all on function public.check_in(uuid,numeric,numeric,numeric) from public, anon, authenticated;
revoke all on function public.fit_status(uuid,int,int) from public, anon, authenticated;
grant execute on function public.reserve_tryon(uuid,uuid,boolean,int,int,numeric) to service_role;
grant execute on function public.fail_tryon(uuid,uuid) to service_role;
grant execute on function public.check_in(uuid,numeric,numeric,numeric) to service_role;
grant execute on function public.fit_status(uuid,int,int) to service_role;
