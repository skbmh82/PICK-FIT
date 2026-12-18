-- PICK FIT: "PICK FIT에 한마디" 의견 + 피팅 결과 평가 (2026-12-18)
-- Supabase Dashboard → SQL Editor 에 붙여넣고 Run

create table public.feedback (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users(id) on delete cascade,
  kind           text not null check (kind in ('voice', 'rating')),  -- voice: 한마디, rating: 피팅 결과 평가
  rating         smallint check (rating in (-1, 1)),                 -- 👍 1 / 👎 -1 (rating 일 때)
  message        text check (char_length(message) <= 1000),
  try_on_id      uuid references public.try_ons(id) on delete set null,
  lang           text,
  status         text not null default 'new' check (status in ('new', 'adopted', 'done', 'rejected')),
  reward_granted boolean not null default false,
  created_at     timestamptz not null default now()
);
create index feedback_created_idx on public.feedback (created_at desc);
create index feedback_user_idx on public.feedback (user_id, created_at desc);
-- 피팅 하나당 평가 1개 (다시 누르면 수정)
create unique index feedback_rating_once on public.feedback (user_id, try_on_id) where kind = 'rating';

alter table public.feedback enable row level security;
create policy "본인 의견 조회" on public.feedback for select using (auth.uid() = user_id);
-- 작성은 서버(service_role)에서만

-- 의견 채택: 상태 변경 + 5 FIT 지급 (중복 지급 방지)
-- 사용 예) select public.adopt_feedback('의견 id');
create or replace function public.adopt_feedback(p_id uuid, p_reward numeric default 5)
returns jsonb
language plpgsql set search_path = '' as $$
declare v_user uuid; v_bal numeric;
begin
  update public.feedback set status = 'adopted', reward_granted = true
   where id = p_id and not reward_granted
   returning user_id into v_user;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found_or_already_rewarded');
  end if;

  insert into public.fit_wallets (user_id) values (v_user) on conflict do nothing;
  update public.fit_wallets set balance = balance + p_reward, updated_at = now()
   where user_id = v_user returning balance into v_bal;
  insert into public.pick_transactions (user_id, type, amount, balance_after, reason, ref_id)
  values (v_user, 'earn', p_reward, v_bal, 'feedback_adopted', p_id);

  return jsonb_build_object('ok', true, 'user_id', v_user, 'balance', v_bal);
end $$;

revoke all on function public.adopt_feedback(uuid, numeric) from public, anon, authenticated;
grant execute on function public.adopt_feedback(uuid, numeric) to service_role;
