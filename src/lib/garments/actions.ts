"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getT } from "@/lib/i18n/server";
import { pathFromPublicUrl, canAccessPath, storageUrl } from "@/lib/storage";

export async function deleteGarment(garmentId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { t } = await getT();
  if (!user) return { error: t("err.login") };

  const { error } = await supabase
    .from("garments")
    .delete()
    .eq("id", garmentId)
    .eq("user_id", user.id);

  if (error) return { error: t("err.deleteFailed") };

  revalidatePath("/wardrobe");
}

const CATEGORIES = ["top", "bottom", "dress", "outer", "etc"];

// 옷장에서 카테고리 변경 (잘못 저장된 하의·상의 바로잡기)
export async function updateGarmentCategory(garmentId: string, category: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { t } = await getT();
  if (!user) return { error: t("err.login") };
  if (!CATEGORIES.includes(category)) return { error: t("err.saveItem") };

  // garments에는 UPDATE RLS 정책이 없음 → 서버에서 본인 소유 확인 후 관리자 권한으로 변경
  const { supabaseAdmin } = await import("@/lib/supabase/admin");
  const { error } = await supabaseAdmin
    .from("garments")
    .update({ category })
    .eq("id", garmentId)
    .eq("user_id", user.id);
  if (error) return { error: t("err.saveItem") };
  revalidatePath("/wardrobe");
}

// destination: "fit" → 피팅 바로 시작 | "wardrobe" → 옷장에 저장
export async function addGarmentByUrl(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { t } = await getT();
  if (!user) redirect("/login");

  let imageUrl = formData.get("imageUrl") as string;
  const sourceUrl = formData.get("sourceUrl") as string;

  // 미리보기용 서명 URL → DB에는 만료 없는 표준 URL로 저장. 남의 파일 경로는 거부
  const path = pathFromPublicUrl(imageUrl);
  if (path) {
    if (!canAccessPath(path, user.id)) return { error: t("err.saveItem") };
    imageUrl = storageUrl(path);
  } else if (!/^https?:\/\//i.test(imageUrl ?? "")) {
    return { error: t("err.saveItem") };
  }
  const shopName = formData.get("shopName") as string;
  const category = formData.get("category") as string;
  const destination = (formData.get("destination") as string) || "fit";
  if (!CATEGORIES.includes(category)) return { error: t("add.pickCategory") };

  const { data, error } = await supabase
    .from("garments")
    .insert({ user_id: user.id, image_url: imageUrl, source_url: sourceUrl, shop_name: shopName, category })
    .select("id")
    .single();

  if (error) return { error: t("err.saveItem") };

  redirect(destination === "wardrobe" ? "/wardrobe" : `/fitting/new?garmentId=${data.id}`);
}

// 샘플 옷으로 바로 피팅: 옷장에 같은 샘플이 있으면 그걸 쓰고, 없으면 추가
export async function addSampleGarment(sampleId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { t } = await getT();
  if (!user) redirect("/login");

  const { SAMPLE_GARMENTS, SAMPLE_BASE } = await import("@/lib/samples");
  const sample = SAMPLE_GARMENTS.find((s) => s.id === sampleId);
  if (!sample) return { error: t("err.saveItem") };
  const imageUrl = SAMPLE_BASE + sample.file;

  const { data: existing } = await supabase
    .from("garments")
    .select("id")
    .eq("user_id", user.id)
    .eq("image_url", imageUrl)
    .limit(1)
    .maybeSingle();

  let garmentId = existing?.id as string | undefined;
  if (!garmentId) {
    const { data, error } = await supabase
      .from("garments")
      .insert({ user_id: user.id, image_url: imageUrl, shop_name: "PICK FIT", category: sample.category })
      .select("id")
      .single();
    if (error) return { error: t("err.saveItem") };
    garmentId = data.id;
  }

  redirect(`/fitting/new?garmentId=${garmentId}`);
}

export async function addGarmentByUpload(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { t } = await getT();
  if (!user) redirect("/login");

  const file = formData.get("file") as File;
  const category = formData.get("category") as string;
  const destination = (formData.get("destination") as string) || "fit";
  if (!CATEGORIES.includes(category)) return { error: t("add.pickCategory") };

  if (!file || file.size === 0) return { error: t("err.chooseFile") };
  if (file.size > 10 * 1024 * 1024) return { error: t("err.fileTooLarge") };

  const ext = file.name.split(".").pop();
  const path = `${user.id}/${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("garments")
    .upload(path, file, { contentType: file.type, upsert: false });

  if (uploadError) return { error: t("err.uploadImage") };

  const { data, error } = await supabase
    .from("garments")
    .insert({ user_id: user.id, image_url: storageUrl(path), category })
    .select("id")
    .single();

  if (error) return { error: t("err.saveItem") };

  redirect(destination === "wardrobe" ? "/wardrobe" : `/fitting/new?garmentId=${data.id}`);
}
