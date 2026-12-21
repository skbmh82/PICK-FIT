-- 옷장에서 옷을 지워도 피팅 결과는 남긴다 (결과는 기존 규칙대로 30일 뒤 자동 삭제)
-- ⚠️ PICK FIT 프로젝트(xxjzdctzprssygxzvxtk)에서 실행
begin;

alter table public.try_ons alter column garment_id drop not null;

alter table public.try_ons drop constraint if exists try_ons_garment_id_fkey;
alter table public.try_ons
  add constraint try_ons_garment_id_fkey
  foreign key (garment_id) references public.garments(id) on delete set null;

commit;
