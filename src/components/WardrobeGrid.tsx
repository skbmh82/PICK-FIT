"use client";

import { useState, useTransition } from "react";
import Link from "@/components/AppLink";
import { deleteGarment, updateGarmentCategory } from "@/lib/garments/actions";
import { useT } from "@/lib/i18n/client";

type Garment = {
  id: string;
  image_url: string;
  category: string | null;
  shop_name: string | null;
};

const CATEGORIES = ["top", "bottom", "dress", "outer", "etc"] as const;
type Category = (typeof CATEGORIES)[number];
const isCategory = (c: string | null): c is Category => !!c && (CATEGORIES as readonly string[]).includes(c);

export default function WardrobeGrid({ garments }: { garments: Garment[] }) {
  const { t } = useT();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Garment | null>(null); // 설정 시트를 연 아이템
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");

  async function handleDelete(id: string) {
    if (!confirm(t("wardrobe.confirmDelete"))) return;
    setEditing(null);
    setDeletingId(id);
    const r = await deleteGarment(id);
    setDeletingId(null);
    if (r?.error) alert(r.error);
  }

  function changeCategory(id: string, category: Category) {
    setError("");
    startTransition(async () => {
      const result = await updateGarmentCategory(id, category);
      if (result?.error) setError(result.error);
      else setEditing(null);
    });
  }

  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {garments.map((item) => (
          <div key={item.id} className="relative group">
            <Link href={`/fitting/new?garmentId=${item.id}`}>
              <div className="rounded-xl overflow-hidden bg-gray-100 aspect-[3/4] relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.image_url}
                  alt={item.category ?? ""}
                  className={`w-full h-full object-cover transition duration-200 ${deletingId === item.id ? "opacity-40" : "group-hover:scale-105"}`}
                />
                {item.shop_name && (
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/50 to-transparent px-2 py-1.5">
                    <p className="text-white text-xs font-medium truncate">{item.shop_name}</p>
                  </div>
                )}
              </div>
            </Link>

            {/* 카테고리 표시 + 누르면 설정 시트 (휴대폰에서도 보이게 항상 표시) */}
            <button
              onClick={() => { setError(""); setEditing(item); }}
              disabled={deletingId === item.id}
              className="absolute top-1.5 left-1.5 flex items-center gap-0.5 rounded-full bg-white/90 pl-2 pr-1.5 py-0.5 text-[11px] font-semibold text-gray-700 shadow-sm"
            >
              {isCategory(item.category) ? t(`cat.${item.category}` as const) : t("cat.etc")}
              <svg viewBox="0 0 24 24" className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
              </svg>
            </button>
          </div>
        ))}
      </div>

      {/* 아이템 설정 시트: 카테고리 변경 · 삭제 */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center" onClick={() => !isPending && setEditing(null)}>
          <div
            className="w-full max-w-lg bg-white rounded-t-3xl p-5 pb-[max(1.25rem,var(--safe-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-gray-200" />
            <div className="flex items-center gap-3 mb-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={editing.image_url} alt="" className="w-12 h-16 rounded-lg object-cover bg-gray-100" />
              <p className="font-bold text-gray-900">{t("wardrobe.edit")}</p>
            </div>

            <p className="text-sm font-medium text-gray-700 mb-2">{t("wardrobe.changeCategory")}</p>
            <div className="flex gap-2 flex-wrap mb-2">
              {CATEGORIES.map((value) => (
                <button
                  key={value}
                  onClick={() => changeCategory(editing.id, value)}
                  disabled={isPending}
                  className={`px-4 py-2 rounded-full text-sm font-medium border transition disabled:opacity-50 ${
                    editing.category === value
                      ? "bg-violet-600 text-white border-violet-600"
                      : "bg-white text-gray-600 border-gray-200 hover:border-violet-300"
                  }`}
                >
                  {t(`cat.${value}` as const)}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-400 mb-5">{t("add.categoryHint")}</p>

            {error && <p className="mb-3 text-sm text-red-500 bg-red-50 rounded-xl px-4 py-2">{error}</p>}

            <button
              onClick={() => handleDelete(editing.id)}
              disabled={isPending}
              className="w-full py-3 rounded-2xl border border-red-200 text-red-500 text-sm font-semibold disabled:opacity-50"
            >
              {t("wardrobe.delete")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
