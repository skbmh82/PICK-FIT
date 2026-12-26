"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import Link from "@/components/AppLink";
import ImageViewer from "@/components/ImageViewer";
import TryOnRating from "@/components/TryOnRating";
import PiPassOffer from "@/components/PiPassOffer";
import { getMyFitStatus, type MyFitStatus } from "@/lib/rewards/actions";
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
  vi: [
    { icon: "📸", title: "Mẹo để có kết quả đẹp", body: "Ảnh toàn thân, đủ sáng giúp AI hiểu dáng người bạn chính xác hơn." },
    { icon: "👗", title: "Bạn hợp với gì?", body: "Muốn tôn dáng? Thử phối quần ống rộng với áo croptop." },
    { icon: "🎨", title: "Mẹo phối màu", body: "Màu trung tính (đen, trắng, xám) hợp với mọi thứ. Hãy bắt đầu từ những món trung tính." },
    { icon: "🛍️", title: "Bạn có biết?", body: "Nhiều đơn hàng online bị trả lại vì mặc lên thấy khác. PICK FIT giúp bạn kiểm tra trước!" },
    { icon: "✨", title: "Quy tắc phối đồ", body: "Tỉ lệ trên-dưới 3:7 giúp bạn trông cao hơn. Áo ngắn, quần dài." },
    { icon: "💡", title: "Chọn hình ảnh", body: "Ảnh sản phẩm nền đơn giản, món đồ trải rõ ràng sẽ cho kết quả tốt hơn." },
    { icon: "🔥", title: "Xu hướng mùa này", body: "Dáng oversize và phối nhiều lớp đang hot! Thử mặc rộng hơn một size xem?" },
    { icon: "👠", title: "Giày cũng quan trọng", body: "Cùng một bộ đồ nhưng khác giày là khác hẳn. Sneaker hay loafer?" },
  ],
  zh: [
    { icon: "📸", title: "试穿效果更好的小贴士", body: "光线明亮的全身照能让 AI 更准确地了解你的身形。" },
    { icon: "👗", title: "什么适合你？", body: "想要显身材？试试阔腿裤搭配短上衣。" },
    { icon: "🎨", title: "配色小技巧", body: "中性色（黑、白、灰）百搭。先从中性色单品开始吧。" },
    { icon: "🛍️", title: "你知道吗？", body: "很多网购退货都是因为穿上后不一样。PICK FIT 帮你先确认！" },
    { icon: "✨", title: "穿搭法则", body: "上下 3:7 的比例显高。上衣短一点，下装长一点。" },
    { icon: "💡", title: "选图技巧", body: "背景简单、衣服平整展开的商品图，试穿效果更好。" },
    { icon: "🔥", title: "本季流行", body: "宽松廓形和叠穿正流行！要不要试试大一码？" },
    { icon: "👠", title: "鞋子也很重要", body: "同一套衣服换双鞋，感觉完全不同。运动鞋还是乐福鞋？" },
  ],
  id: [
    { icon: "📸", title: "Tips hasil lebih bagus", body: "Foto seluruh badan yang terang membantu AI memahami bentuk tubuhmu." },
    { icon: "👗", title: "Apa yang cocok untukmu?", body: "Mau siluet yang pas? Coba padukan celana lebar dengan atasan crop." },
    { icon: "🎨", title: "Tips padu warna", body: "Warna netral (hitam, putih, abu-abu) cocok dengan apa saja. Mulai dari item netral." },
    { icon: "🛍️", title: "Tahukah kamu?", body: "Banyak barang online dikembalikan karena terlihat beda saat dipakai. PICK FIT membantumu cek dulu!" },
    { icon: "✨", title: "Aturan gaya", body: "Rasio atas-bawah 3:7 membuatmu terlihat lebih tinggi. Atasan pendek, bawahan panjang." },
    { icon: "💡", title: "Memilih gambar", body: "Foto produk berlatar polos dengan pakaian terbentang jelas memberi hasil lebih baik." },
    { icon: "🔥", title: "Tren musim ini", body: "Siluet oversized dan layering sedang tren! Coba satu ukuran lebih besar?" },
    { icon: "👠", title: "Sepatu juga penting", body: "Pakaian yang sama terasa beda dengan sepatu lain. Sneakers atau loafers?" },
  ],
  ja: [
    { icon: "📸", title: "きれいに仕上げるコツ", body: "明るい場所で撮った全身写真ほど、AIが体型を正確に読み取れます。" },
    { icon: "👗", title: "似合う服は？", body: "スタイルよく見せたいなら、ワイドパンツ×短め丈トップスを試してみて。" },
    { icon: "🎨", title: "色合わせのコツ", body: "ベーシックカラー（黒・白・グレー）は何にでも合います。まずはベーシックから。" },
    { icon: "🛍️", title: "知っていましたか？", body: "ネット通販の返品の多くは「着てみたら違った」が理由。PICK FITで先にチェック！" },
    { icon: "✨", title: "スタイリングの法則", body: "上下3:7のバランスで背が高く見えます。トップスは短く、ボトムスは長く。" },
    { icon: "💡", title: "画像選びのコツ", body: "背景がシンプルで服がきれいに広がった商品画像ほど、仕上がりが良くなります。" },
    { icon: "🔥", title: "今季のトレンド", body: "オーバーサイズとレイヤードが人気！ワンサイズ上を試してみては？" },
    { icon: "👠", title: "靴も大事", body: "同じ服でも靴で雰囲気がガラッと変わります。スニーカー派？ローファー派？" },
  ],
  th: [
    { icon: "📸", title: "เคล็ดลับให้ผลดีขึ้น", body: "รูปเต็มตัวในที่สว่างช่วยให้ AI เข้าใจรูปร่างคุณได้แม่นยำขึ้น" },
    { icon: "👗", title: "อะไรที่เหมาะกับคุณ?", body: "อยากได้ลุคที่ดูดี? ลองกางเกงขากว้างคู่กับเสื้อครอป" },
    { icon: "🎨", title: "เคล็ดลับจับคู่สี", body: "สีกลาง (ดำ ขาว เทา) เข้ากับทุกอย่าง เริ่มจากไอเทมสีกลางก่อน" },
    { icon: "🛍️", title: "รู้หรือไม่?", body: "ของออนไลน์หลายชิ้นถูกคืนเพราะใส่แล้วไม่เหมือนที่คิด PICK FIT ช่วยให้ลองก่อน!" },
    { icon: "✨", title: "กฎการแต่งตัว", body: "สัดส่วนบน-ล่าง 3:7 ช่วยให้ดูสูงขึ้น เสื้อสั้น กางเกงยาว" },
    { icon: "💡", title: "การเลือกรูป", body: "รูปสินค้าพื้นหลังเรียบ เห็นชุดชัดเจน จะให้ผลดีกว่า" },
    { icon: "🔥", title: "เทรนด์ซีซันนี้", body: "ทรงโอเวอร์ไซซ์และการใส่เลเยอร์กำลังมา! ลองใหญ่ขึ้นหนึ่งไซซ์ไหม?" },
    { icon: "👠", title: "รองเท้าก็สำคัญ", body: "ชุดเดียวกันแต่เปลี่ยนรองเท้า ลุคเปลี่ยนเลย สนีกเกอร์หรือโลฟเฟอร์?" },
  ],
  hi: [
    { icon: "📸", title: "बेहतर नतीजों के लिए टिप", body: "अच्छी रोशनी में पूरी बॉडी की फ़ोटो से AI आपकी बनावट बेहतर समझता है।" },
    { icon: "👗", title: "आप पर क्या जँचेगा?", body: "अच्छा सिल्हूट चाहिए? वाइड-लेग बॉटम के साथ क्रॉप टॉप आज़माएँ।" },
    { icon: "🎨", title: "रंग मिलाने की टिप", body: "न्यूट्रल रंग (काला, सफ़ेद, ग्रे) हर चीज़ के साथ चलते हैं। न्यूट्रल से शुरू करें।" },
    { icon: "🛍️", title: "क्या आप जानते हैं?", body: "कई ऑनलाइन रिटर्न इसलिए होते हैं क्योंकि पहनने पर कपड़े अलग लगते हैं। PICK FIT पहले जाँचने में मदद करता है!" },
    { icon: "✨", title: "स्टाइलिंग नियम", body: "ऊपर-नीचे 3:7 का अनुपात आपको लंबा दिखाता है। टॉप छोटा, बॉटम लंबा।" },
    { icon: "💡", title: "तस्वीर चुनना", body: "सादे बैकग्राउंड और साफ़ फैले कपड़े वाली प्रोडक्ट फ़ोटो बेहतर नतीजा देती है।" },
    { icon: "🔥", title: "इस सीज़न का ट्रेंड", body: "ओवरसाइज़्ड सिल्हूट और लेयरिंग ट्रेंड में हैं! एक साइज़ बड़ा आज़माएँ?" },
    { icon: "👠", title: "जूते भी मायने रखते हैं", body: "एक ही आउटफ़िट दूसरे जूतों के साथ बिल्कुल अलग लगता है। स्नीकर्स या लोफ़र्स?" },
  ],
  fil: [
    { icon: "📸", title: "Tip para sa mas magandang resulta", body: "Mas naiintindihan ng AI ang hugis mo sa maliwanag na full-body na larawan." },
    { icon: "👗", title: "Ano ang bagay sa iyo?", body: "Gusto ng magandang silhouette? Subukan ang wide-leg na pang-ibaba at cropped top." },
    { icon: "🎨", title: "Tip sa pagtutugma ng kulay", body: "Bagay ang neutral (itim, puti, abo) sa lahat. Magsimula sa neutral na damit." },
    { icon: "🛍️", title: "Alam mo ba?", body: "Maraming online return dahil iba ang itsura kapag suot na. Tinutulungan ka ng PICK FIT na tingnan muna!" },
    { icon: "✨", title: "Panuntunan sa styling", body: "Sa 3:7 na ratio ng itaas at ibaba, mukha kang mas matangkad. Maikli sa itaas, mahaba sa ibaba." },
    { icon: "💡", title: "Pagpili ng larawan", body: "Mas maganda ang resulta sa product photo na simple ang background at malinaw ang damit." },
    { icon: "🔥", title: "Uso ngayong season", body: "Uso ang oversized at layering! Subukan kaya ang isang size na mas malaki?" },
    { icon: "👠", title: "Mahalaga rin ang sapatos", body: "Iba ang dating ng parehong outfit sa ibang sapatos. Sneakers o loafers?" },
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
  vi: [
    { label: "Ảnh", desc: "Đang nhận diện dáng người và tư thế" },
    { label: "Món đồ", desc: "Đang đọc họa tiết và chất liệu" },
    { label: "AI thử đồ", desc: "Đang mặc món đồ lên người bạn" },
    { label: "Hoàn thiện", desc: "Đang chỉnh chi tiết" },
  ],
  zh: [
    { label: "分析照片", desc: "正在识别身形和姿势" },
    { label: "分析衣服", desc: "正在读取图案和面料" },
    { label: "AI 试穿", desc: "正在把衣服穿到你身上" },
    { label: "收尾", desc: "正在打磨细节" },
  ],
  id: [
    { label: "Foto", desc: "Mengenali bentuk tubuh dan pose" },
    { label: "Pakaian", desc: "Membaca motif dan bahan" },
    { label: "AI coba", desc: "Memakaikan pakaian padamu" },
    { label: "Selesai", desc: "Merapikan detail" },
  ],
  ja: [
    { label: "写真分析", desc: "体型とポーズを認識中" },
    { label: "服の分析", desc: "柄と素材を読み取り中" },
    { label: "AI試着", desc: "服をあなたに合わせて描画中" },
    { label: "仕上げ", desc: "細部を整えています" },
  ],
  th: [
    { label: "รูป", desc: "กำลังจดจำรูปร่างและท่าทาง" },
    { label: "ชุด", desc: "กำลังอ่านลวดลายและเนื้อผ้า" },
    { label: "AI ลองชุด", desc: "กำลังใส่ชุดให้คุณ" },
    { label: "เก็บงาน", desc: "กำลังเก็บรายละเอียด" },
  ],
  hi: [
    { label: "फ़ोटो", desc: "आपकी बनावट और पोज़ पहचान रहे हैं" },
    { label: "कपड़ा", desc: "पैटर्न और फ़ैब्रिक पढ़ रहे हैं" },
    { label: "AI फ़िट", desc: "कपड़ा आप पर बना रहे हैं" },
    { label: "फ़िनिश", desc: "बारीकियाँ सुधार रहे हैं" },
  ],
  fil: [
    { label: "Larawan", desc: "Kinikilala ang hugis at pose mo" },
    { label: "Damit", desc: "Binabasa ang disenyo at tela" },
    { label: "AI fit", desc: "Isinusuot ang damit sa iyo" },
    { label: "Tapos", desc: "Inaayos ang mga detalye" },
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
  const [startSave, setStartSave] = useState(false);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [fitStatus, setFitStatus] = useState<MyFitStatus | null>(null);

  // 결과가 나온 뒤 남은 이용권 확인 (다 썼으면 이어서 구매 안내)
  useEffect(() => {
    if (status !== "done") return;
    getMyFitStatus().then(setFitStatus).catch(() => {});
  }, [status]);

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

        {/* 베타 안내 — 기다리는 동안 항상 보이게 고정 */}
        <p className="rounded-2xl bg-amber-50 border border-amber-100 px-4 py-3 mb-3 text-xs text-amber-800 leading-relaxed break-keep">
          🧪 {t("result.betaNotice")}
        </p>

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
          onClose={() => {
            setViewerIndex(null);
            setStartSave(false);
          }}
          startSave={startSave}
        />
      )}
      <button
        type="button"
        onClick={() => {
          setStartSave(false);
          setViewerIndex(0);
        }}
        aria-label={t("result.viewLarge")}
        className="block w-full rounded-2xl overflow-hidden bg-gray-100 mb-2 aspect-[3/4] cursor-zoom-in"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={resultUrl!} alt={t("alt.result")} className="w-full h-full object-cover" />
      </button>
      <p className="mb-4 text-center text-xs text-gray-500 leading-relaxed break-keep text-balance">{t("result.aiNote")}</p>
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
      <TryOnRating tryOnId={id} />
      {/* 방금 마지막 이용권을 썼으면 여기서 바로 이어서 구매 */}
      {fitStatus && fitStatus.pass_mode === "pi" && fitStatus.free_left <= 0 && !fitStatus.pi_bought_today && fitStatus.global_left > 0 && (
        <div className="mb-4">
          <p className="mb-2 text-sm font-semibold text-gray-700">{t("result.outOfPass")}</p>
          <PiPassOffer price={fitStatus.pi_price} tryOns={fitStatus.pi_tryons} bonus={fitStatus.pi_bonus} />
        </div>
      )}
      <div className="flex gap-3">
        {/* 링크로 사진을 열면 Pi Browser에서 원본 크기로 잘려 보임 → 크게 보기 화면의 저장 방식 사용 */}
        <button
          type="button"
          onClick={() => {
            setStartSave(true);
            setViewerIndex(0);
          }}
          className="flex-1 py-3 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-medium rounded-2xl text-center"
        >
          {t("result.save")}
        </button>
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
