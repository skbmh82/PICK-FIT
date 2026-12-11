-- PICK FIT: 친구 초대 (2026-12-10)
-- Supabase Dashboard → SQL Editor 에 붙여넣고 Run

-- 한 사람은 한 번만 초대받을 수 있음
create unique index if not exists referrals_referee_unique on public.referrals (referee_id);

-- 사용자가 직접 초대 기록을 만들지 못하게 (서버 함수로만 생성)
drop policy if exists "초대 생성" on public.referrals;

-- 초대 연결: 초대 코드 → 초대한 사람. 신규 가입자(7일 이내)만, 본인 초대 불가, 1회만
create or replace function public.attach_referral(p_referee uuid, p_code text)
returns jsonb
language plpgsql set search_path = '' as $$
declare v_referrer uuid;
begin
  select user_id into v_referrer from public.fit_wallets where invite_code = lower(trim(p_code));
  if v_referrer is null then return jsonb_build_object('ok', false, 'reason', 'invalid_code'); end if;
  if v_referrer = p_referee then return jsonb_build_object('ok', false, 'reason', 'self'); end if;
  if not exists (select 1 from public.users where id = p_referee and created_at > now() - interval '7 days') then
    return jsonb_build_object('ok', false, 'reason', 'not_new_user');
  end if;
  insert into public.referrals (referrer_id, referee_id) values (v_referrer, p_referee)
  on conflict (referee_id) do nothing;
  if not found then return jsonb_build_object('ok', false, 'reason', 'already_referred'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- 초대 완료: 초대받은 사람의 첫 피팅 완료 시 호출. 보상이 켜져 있으면 양쪽에 FIT 지급 (1회만)
create or replace function public.complete_referral(p_referee uuid, p_reward numeric, p_enabled boolean)
returns jsonb
language plpgsql set search_path = '' as $$
declare r public.referrals; v_bal numeric; v_user uuid;
begin
  update public.referrals
     set status = 'completed', reward_granted = p_enabled
   where referee_id = p_referee and status = 'pending'
   returning * into r;
  if not found then return jsonb_build_object('ok', false); end if;
  if not p_enabled then return jsonb_build_object('ok', true, 'rewarded', false); end if;

  foreach v_user in array array[r.referrer_id, r.referee_id] loop
    insert into public.fit_wallets (user_id) values (v_user) on conflict do nothing;
    update public.fit_wallets set balance = balance + p_reward, updated_at = now()
     where user_id = v_user returning balance into v_bal;
    insert into public.pick_transactions (user_id, type, amount, balance_after, reason, ref_id)
    values (v_user, 'earn', p_reward, v_bal, 'referral', r.id);
  end loop;
  return jsonb_build_object('ok', true, 'rewarded', true);
end $$;

-- 초대 코드가 지갑에 있으므로, 화면 표시 전에 지갑을 만들어 둠
create or replace function public.ensure_wallet(p_user uuid)
returns text
language plpgsql set search_path = '' as $$
declare v_code text;
begin
  insert into public.fit_wallets (user_id) values (p_user) on conflict do nothing;
  select invite_code into v_code from public.fit_wallets where user_id = p_user;
  return v_code;
end $$;

revoke all on function public.attach_referral(uuid,text) from public, anon, authenticated;
revoke all on function public.complete_referral(uuid,numeric,boolean) from public, anon, authenticated;
revoke all on function public.ensure_wallet(uuid) from public, anon, authenticated;
grant execute on function public.attach_referral(uuid,text) to service_role;
grant execute on function public.complete_referral(uuid,numeric,boolean) to service_role;
grant execute on function public.ensure_wallet(uuid) to service_role;
