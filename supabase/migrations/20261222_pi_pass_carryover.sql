-- Pi 이용권: 산 횟수는 다 쓸 때까지 유지 (자정 리셋 없음). 구매는 여전히 하루 1번.
create or replace function public.pass_counts(p_user uuid, p_welcome_count integer, p_welcome_days integer, p_daily_free integer)
 returns jsonb
 language plpgsql
 stable
 set search_path to ''
as $function$
declare
  v_day date := public.kst_today();
  v_created timestamptz;
  v_until timestamptz;
  v_welcome_used int; v_welcome_left int := 0;
  v_pi_total int; v_pi_used int; v_pi_today int;
  v_free_used int;
begin
  select created_at into v_created from public.users where id = p_user;
  v_until := v_created + make_interval(days => p_welcome_days);
  if v_created is not null and now() < v_until then
    select count(*) into v_welcome_used from public.tryon_charges
     where user_id = p_user and charge_type = 'welcome' and not refunded;
    v_welcome_left := greatest(p_welcome_count - v_welcome_used, 0);
  end if;

  -- 지금까지 산 전체 횟수 - 지금까지 쓴 전체 횟수
  select coalesce(sum(tryons), 0), count(*) filter (where day = v_day)
    into v_pi_total, v_pi_today
    from public.pi_payments
   where user_id = p_user and status = 'completed';
  select count(*) into v_pi_used from public.tryon_charges
   where user_id = p_user and charge_type = 'pi_daily' and not refunded;

  select count(*) into v_free_used from public.tryon_charges
   where user_id = p_user and day = v_day and charge_type = 'free' and not refunded;

  return jsonb_build_object(
    'welcome_left', v_welcome_left,
    'welcome_until', case when v_welcome_left > 0 then v_until else null end,
    'pi_left', greatest(v_pi_total - v_pi_used, 0),
    'pi_bought_today', v_pi_today > 0,
    'daily_free_left', greatest(p_daily_free - v_free_used, 0)
  );
end $function$;
