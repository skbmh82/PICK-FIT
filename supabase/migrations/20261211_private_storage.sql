-- garments 버킷 비공개 전환 + Storage 정책 정리
-- 앱은 서버(service_role)에서 서명 URL(1시간)을 만들어 화면·AI에 전달한다.

-- 1) 버킷 비공개: 공개 URL로는 더 이상 열리지 않음
update storage.buckets set public = false where id = 'garments';

-- 2) 누구나 읽기 정책 삭제
drop policy if exists "public read" on storage.objects;

-- 3) 업로드: 아무 폴더 → 본인 폴더({uid}/...)만
drop policy if exists "authenticated upload" on storage.objects;
create policy "owner upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'garments' and (auth.uid())::text = (storage.foldername(name))[1]);

-- 4) 읽기: 본인 폴더만 (업로드 응답 등에 필요할 수 있음)
drop policy if exists "owner read" on storage.objects;
create policy "owner read" on storage.objects
  for select to authenticated
  using (bucket_id = 'garments' and (auth.uid())::text = (storage.foldername(name))[1]);

-- "owner delete"(본인 폴더 삭제)는 그대로 유지
