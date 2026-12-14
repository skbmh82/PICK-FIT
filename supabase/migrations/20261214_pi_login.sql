-- Pi 로그인: Pi 사용자 이름 저장 + Pi uid 중복 방지
alter table public.users add column if not exists pi_username text;

create unique index if not exists users_pi_uid_key
  on public.users (pi_uid)
  where pi_uid is not null;
