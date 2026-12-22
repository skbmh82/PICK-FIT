-- PICK FIT: "이 옷, 나랑 어울려요?" 를 품질 평가(👍👎)와 따로 저장 (2026-12-22)
-- kind = 'suit', rating 1 = 잘 어울려요 / -1 = 안 어울려요 (사기 전에 걸러낸 옷)
-- Supabase Dashboard → PICK FIT 프로젝트 → SQL Editor 에 붙여넣고 Run

alter table public.feedback drop constraint if exists feedback_kind_check;
alter table public.feedback add constraint feedback_kind_check check (kind in ('voice', 'rating', 'suit'));

-- 피팅 하나당 1개 (다시 누르면 수정)
create unique index if not exists feedback_suit_once on public.feedback (user_id, try_on_id) where kind = 'suit';

-- 예전 👎 이유 '나와 안 어울려요'([style]) → 안 어울려요(suit -1)로 옮기고, 품질 평가에서는 이유만 뺌
insert into public.feedback (user_id, kind, rating, try_on_id, lang, created_at)
select user_id, 'suit', -1, try_on_id, lang, created_at
  from public.feedback
 where kind = 'rating' and message like '[style]%' and try_on_id is not null
on conflict do nothing;

-- 이유만 누르고 글이 없던 👎는 품질 불만이 아니었으므로 지움
delete from public.feedback
 where kind = 'rating' and trim(message) = '[style]';

update public.feedback
   set message = nullif(trim(regexp_replace(message, '^\[style\] ?', '')), '')
 where kind = 'rating' and message like '[style]%';
