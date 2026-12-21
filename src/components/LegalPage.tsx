import Link from "@/components/AppLink";

export type LegalDoc = {
  title: string;
  effective: string;
  intro: string;
  sections: { h: string; body: string[] }[]; // "- " 로 시작하면 목록 항목
};

type Props = { doc: LegalDoc; lang: "ko" | "en"; path: string };

export default function LegalPage({ doc, lang, path }: Props) {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-lg mx-auto px-4 pt-6 pb-16">
        <div className="flex items-center justify-between mb-6">
          <Link href="/home" className="text-xl font-bold text-gray-900">
            PICK<span className="text-violet-600">FIT</span>
          </Link>
          <div className="flex rounded-full bg-white border border-gray-200 p-0.5 text-xs font-semibold">
            {(["ko", "en"] as const).map((l) => (
              <Link
                key={l}
                href={`${path}?lang=${l}`}
                className={`px-3 py-1 rounded-full transition ${
                  lang === l ? "bg-violet-600 text-white" : "text-gray-500"
                }`}
              >
                {l === "ko" ? "한국어" : "English"}
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
          <h1 className="text-xl font-extrabold text-gray-900">{doc.title}</h1>
          <p className="text-xs text-gray-400 mt-1">{doc.effective}</p>
          <p className="text-sm text-gray-600 leading-relaxed mt-4">{doc.intro}</p>

          <div className="mt-6 space-y-6">
            {doc.sections.map((s) => (
              <section key={s.h}>
                <h2 className="text-sm font-bold text-gray-900 mb-2">{s.h}</h2>
                <div className="space-y-1.5">
                  {s.body.map((line, i) =>
                    line.startsWith("- ") ? (
                      <p key={i} className="text-sm text-gray-600 leading-relaxed pl-4 relative">
                        <span className="absolute left-1 text-violet-400">•</span>
                        {line.slice(2)}
                      </p>
                    ) : (
                      <p key={i} className="text-sm text-gray-600 leading-relaxed">{line}</p>
                    )
                  )}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
