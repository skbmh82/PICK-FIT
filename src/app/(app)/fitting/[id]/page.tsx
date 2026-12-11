"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import ImageViewer from "@/components/ImageViewer";
import { useT } from "@/lib/i18n/client";

type Status = "processing" | "done" | "failed";

const TIPS = {
  ko: [
    { icon: "📸", title: "더 좋은 피팅을 위한 팁", body: "전신이 잘 보이는 밝은 곳에서 찍은 사진일수록 AI가 더 정확하게 분석해요." },
    { icon: "👗", title: "어떤 옷이 잘 어울릴까요?", body: "체형에 맞는 실루엣을 찾고 있다면 와이드핏 하의와 크롭 상의 조합을 시도해보세요." },
    { icon: "🎨", title: "컬러 매칭 꿀팁", body: "무채색(블랙·화이트·그레이)은 어떤 색과도 잘 어울려요. 처음엔 무채색 아이템부터 시작해보세요." },
    { icon: "🛍️", title: "알고 계셨나요?", body: "온라인 쇼핑 반품의 70%는 '실제로 입어보니 다르다'는 이유예요. PICK FIT이 해결합니다!" },
    { icon: "✨", title: "스타일링 법칙", body: "3:7 비율로 옷을 입으면 키가 더 커 보여요. 상의를 짧게, 하의를 길게 연출해보세요." },
    { icon: "💡", title: "이미지 선택 팁", body: "배경이 단순하고 옷이 잘 펼쳐진 상품 이미지를 선택하면 피팅 정확도가 올라가요." },
    { icon: "🔥", title: "이번 시즌 트렌드", body: "오버사이즈 실루엣과 레이어링이 핫트렌드! 한 사이즈 크게 입어보는 건 어떨까요?" },
    { icon: "👠", title: "신발도 중요해요", body: "같은 옷도 신발에 따라 전혀 다른 무드가 나와요. 스니커즈 vs 로퍼, 당신의 선택은?" },
  ],
  en: [
    { icon: "📸", title: "Tip for better results", body: "Bright, full-body photos help the AI understand your shape more accurately." },
    { icon: "👗", title: "What suits you?", body: "Looking for a flattering silhouette? Try pairing wide-leg bottoms with a cropped top." },
    { icon: "🎨", title: "Color matching tip", body: "Neutrals (black, white, gray) go with everything. Start with neutral pieces." },
    { icon: "🛍️", title: "Did you know?", body: "Many online returns happen because clothes look different once you wear them. PICK FIT helps you check first!" },
    { icon: "✨", title: "Styling rule", body: "A 3:7 top-to-bottom ratio makes you look taller. Go short on top and long on the bottom." },
    { icon: "💡", title: "Choosing an image", body: "Product photos with a plain background and the item laid out clearly give better results." },
    { icon: "🔥", title: "This season's trend", body: "Oversized silhouettes and layering are in! Why not try one size up?" },
    { icon: "👠", title: "Shoes matter too", body: "The same outfit feels completely different with other shoes. Sneakers or loafers?" },
  ],
};

const STAGES = {
  ko: [
    { label: "사진 분석", desc: "체형과 자세를 인식하고 있어요" },
    { label: "옷 분석", desc: "옷의 패턴과 소재를 파악 중이에요" },
    { label: "AI 피팅", desc: "내 몸에 옷을 맞춰 그리는 중이에요" },
    { label: "마무리", desc: "디테일을 다듬고 있어요" },
  ],
  en: [
    { label: "Photo", desc: "Recognizing your shape and pose" },
    { label: "Item", desc: "Reading the pattern and fabric" },
    { label: "AI fit", desc: "Drawing the item onto you" },
    { label: "Finish", desc: "Polishing the details" },
  ],
};
function FittingResultInner() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { t, lang } = useT();
  const tips = TIPS[lang];
  const stages = STAGES[lang];

  const userImg = params.get("userImg") ?? "";
  const garmImg = params.get("garmImg") ?? "";

  const [status, setStatus] = useState<Status>("processing");
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [tipIdx, setTipIdx] = useState(0);
  const [stageIdx, setStageIdx] = useState(0);
  const [tipVisible, setTipVisible] = useState(true);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 경과 시간
  useEffect(() => {
    if (status !== "processing") return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [status]);

  // 단계 진행 (20초마다)
  useEffect(() => {
    if (status !== "processing") return;
    const t = setInterval(() => setStageIdx((i) => Math.min(i + 1, STAGES.ko.length - 1)), 20000);
    return () => clearInterval(t);
  }, [status]);

  // 팁 슬라이드 (8초마다 페이드)
  useEffect(() => {
    if (status !== "processing") return;
    const t = setInterval(() => {
      setTipVisible(false);
      setTimeout(() => {
        setTipIdx((i) => (i + 1) % TIPS.ko.length);
        setTipVisible(true);
      }, 400);
    }, 8000);
    return () => clearInterval(t);
  }, [status]);

  // 피팅 시작/재개. 서버가 중복 실행을 막으므로 새로고침·뒤로가기로 다시 열려도 과금 없이
  // 완료된 결과를 보여주거나 진행 중인 예측을 이어서 폴링함
  useEffect(() => {
    let cancelled = false;
    const later = (fn: () => void, ms: number) => {
      if (!cancelled) pollTimerRef.current = setTimeout(fn, ms);
    };
    const finish = (url: string) => { if (!cancelled) { setResultUrl(url); setStatus("done"); } };
    const fail = (msg: string) => { if (!cancelled) { setErrorMsg(msg); setStatus("failed"); } };

    async function poll(predictionId: string) {
      try {
        const res = await fetch(`/api/tryon/poll?id=${predictionId}&tryOnId=${id}`);
        const data = await res.json();
        if (data.status === "done") finish(data.resultUrl);
        else if (data.status === "failed" || !res.ok) fail(data.error ?? t("tryon.aiFailed"));
        else later(() => poll(predictionId), 5000);
      } catch {
        later(() => poll(predictionId), 5000);
      }
    }

    async function start() {
      try {
        const res = await fetch("/api/tryon", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tryOnId: id, userImageUrl: userImg, garmentImageUrl: garmImg }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (data.status === "done") finish(data.resultUrl);
        else if (data.predictionId) poll(data.predictionId);
        else if (res.status === 202) later(start, 3000); // 다른 요청이 예측을 만드는 중
        else fail(data.error ?? t("result.startFailed"));
      } catch (e) {
        fail(e instanceof Error ? e.message : t("result.networkError"));
      }
    }

    start();
    return () => {
      cancelled = true;
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    };
    // t는 언어가 바뀔 때만 달라짐 — 피팅을 다시 시작하지 않도록 의존성에서 제외
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, userImg, garmImg]);

  // ── 로딩 화면 ──────────────────────────────────────
  if (status === "processing") {
    const progress = Math.min((elapsed / 90) * 100, 95);

    return (
      <div className="min-h-screen flex flex-col px-4 pt-6 pb-8">

        {/* 상단: 내 사진 + 옷 미리보기 */}
        <div className="flex gap-3 mb-6">
          <div className="flex-1 rounded-2xl overflow-hidden bg-gray-100 aspect-[3/4] relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={decodeURIComponent(userImg)} alt={t("alt.myPhoto")} className="w-full h-full object-cover" />
            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/50 to-transparent py-2 text-center">
              <p className="text-white text-xs font-medium">{t("alt.myPhoto")}</p>
            </div>
          </div>

          {/* 가운데 AI 애니메이션 */}
          <div className="flex flex-col items-center justify-center gap-2 w-10">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center animate-pulse">
              <span className="text-white text-xs">AI</span>
            </div>
            <div className="flex flex-col gap-1">
              {[0,1,2].map((i) => (
                <div key={i} className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-bounce" style={{ animationDelay: `${i * 0.2}s` }} />
              ))}
            </div>
          </div>

          <div className="flex-1 rounded-2xl overflow-hidden bg-gray-100 aspect-[3/4] relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={decodeURIComponent(garmImg)} alt={t("alt.garment")} className="w-full h-full object-cover" />
            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/50 to-transparent py-2 text-center">
              <p className="text-white text-xs font-medium">{t("alt.garment")}</p>
            </div>
          </div>
        </div>

        {/* 진행 단계 */}
        <div className="flex justify-between mb-2 px-1">
          {stages.map((stage, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-500 ${
                i < stageIdx ? "bg-violet-600 text-white" :
                i === stageIdx ? "bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white scale-110 shadow-lg shadow-violet-200" :
                "bg-gray-100 text-gray-400"
              }`}>
                {i < stageIdx ? "✓" : i + 1}
              </div>
              <p className={`text-xs font-medium transition-colors ${i === stageIdx ? "text-violet-600" : "text-gray-400"}`}>
                {stage.label}
              </p>
            </div>
          ))}
        </div>

        {/* 프로그레스 바 */}
        <div className="w-full bg-gray-100 rounded-full h-2 mb-2">
          <div
            className="bg-gradient-to-r from-violet-600 to-fuchsia-600 h-2 rounded-full transition-all duration-1000"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex justify-between mb-6">
          <p className="text-xs text-violet-600 font-medium">{stages[stageIdx].desc}</p>
          <p className="text-xs text-gray-400">{t("result.elapsed", { n: elapsed })}</p>
        </div>

        {/* 팁 카드 */}
        <div
          className="rounded-2xl bg-gradient-to-br from-violet-50 to-fuchsia-50 border border-violet-100 p-4 flex-1 flex flex-col justify-center transition-opacity duration-400"
          style={{ opacity: tipVisible ? 1 : 0 }}
        >
          <div className="text-center mb-3">
            <span className="text-3xl">{tips[tipIdx].icon}</span>
          </div>
          <p className="text-sm font-bold text-violet-700 text-center mb-2">{tips[tipIdx].title}</p>
          <p className="text-sm text-gray-600 text-center leading-relaxed">{tips[tipIdx].body}</p>

          {/* 팁 인디케이터 */}
          <div className="flex justify-center gap-1.5 mt-4">
            {tips.map((_, i) => (
              <button
                key={i}
                onClick={() => { setTipVisible(false); setTimeout(() => { setTipIdx(i); setTipVisible(true); }, 300); }}
                className={`rounded-full transition-all ${i === tipIdx ? "w-4 h-1.5 bg-violet-500" : "w-1.5 h-1.5 bg-violet-200"}`}
              />
            ))}
          </div>
        </div>

        <p className="text-center text-xs text-gray-400 mt-4">
          {t("result.working")}
        </p>
      </div>
    );
  }

  // ── 실패 화면 ──────────────────────────────────────
  if (status === "failed") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4">
        <div className="text-center">
          <p className="text-4xl mb-4">😢</p>
          <p className="text-lg font-bold text-gray-900 mb-2">{t("result.failTitle")}</p>
          <p className="text-sm text-gray-500 mb-2">{t("result.failSub")}</p>
          {errorMsg && (
            <p className="text-xs text-red-400 bg-red-50 rounded-xl px-4 py-2 mb-6 max-w-xs mx-auto break-all">{errorMsg}</p>
          )}
          <button
            onClick={() => router.back()}
            className="px-6 py-3 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-medium rounded-2xl"
          >
            {t("result.retry")}
          </button>
        </div>
      </div>
    );
  }

  // ── 결과 화면 ──────────────────────────────────────
  return (
    <div className="px-4 pt-6 pb-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-lg font-bold text-gray-900">{t("result.title")}</h1>
        <Link href="/home" className="text-sm text-gray-400 hover:text-gray-600">{t("result.home")}</Link>
      </div>
      {viewerIndex !== null && (
        <ImageViewer
          images={[resultUrl!]}
          index={0}
          onIndexChange={setViewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      )}
      <button
        type="button"
        onClick={() => setViewerIndex(0)}
        aria-label={t("result.viewLarge")}
        className="block w-full rounded-2xl overflow-hidden bg-gray-100 mb-4 aspect-[3/4] cursor-zoom-in"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={resultUrl!} alt={t("alt.result")} className="w-full h-full object-cover" />
      </button>
      <div className="flex gap-3 mb-6">
        <div className="flex-1 text-center">
          <div className="rounded-xl overflow-hidden aspect-[3/4] bg-gray-100 mb-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={decodeURIComponent(userImg)} alt={t("alt.myPhoto")} className="w-full h-full object-cover" />
          </div>
          <p className="text-xs text-gray-400">{t("alt.myPhoto")}</p>
        </div>
        <div className="flex items-center text-gray-300 text-xl">→</div>
        <div className="flex-1 text-center">
          <div className="rounded-xl overflow-hidden aspect-[3/4] bg-gray-100 mb-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={decodeURIComponent(garmImg)} alt={t("alt.garment")} className="w-full h-full object-cover" />
          </div>
          <p className="text-xs text-gray-400">{t("alt.garment")}</p>
        </div>
      </div>
      <div className="flex gap-3">
        <a
          href={resultUrl!}
          download="pickfit-result.jpg"
          className="flex-1 py-3 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-medium rounded-2xl text-center"
        >
          {t("result.save")}
        </a>
        <Link
          href="/wardrobe"
          className="flex-1 py-3 border border-violet-200 text-violet-600 text-sm font-medium rounded-2xl text-center"
        >
          {t("result.tryAnother")}
        </Link>
      </div>
    </div>
  );
}

export default function FittingResultPage() {
  return (
    <Suspense>
      <FittingResultInner />
    </Suspense>
  );
}
