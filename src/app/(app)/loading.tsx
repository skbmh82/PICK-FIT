// 탭 이동 시 서버 응답 전까지 즉시 보여주는 화면 (하단 탭바는 레이아웃에 있어 그대로 유지)
export default function AppLoading() {
  return (
    <div className="px-4 pt-6 pb-4 animate-pulse" aria-busy="true">
      <div className="h-7 w-32 rounded-lg bg-gray-200 mb-6" />
      <div className="h-32 rounded-3xl bg-gray-200 mb-5" />
      <div className="grid grid-cols-3 gap-2.5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="aspect-[3/4] rounded-2xl bg-gray-200" />
        ))}
      </div>
    </div>
  );
}
