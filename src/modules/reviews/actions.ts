"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertRole } from "@/modules/auth/session";
import { toActionError, AppError, type ActionResult } from "@/lib/errors";
import { notify } from "@/modules/notifications/service";

export async function submitSellerReviewAction(params: {
  quotationId: string;
  rating: number;
  comment?: string;
}): Promise<ActionResult> {
  try {
    const auth = await assertRole(["customer"]);
    const rating = Math.round(Number(params.rating));
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new AppError("Please select a star rating from 1 to 5.", "VALIDATION_ERROR", 400);
    }

    const cleanComment = (params.comment ?? "").trim().slice(0, 1000);
    const admin = createAdminClient();

    const { data: outcome } = await admin
      .from("transaction_outcomes")
      .select("id, business_id, customer_id, status")
      .eq("selected_quotation_id", params.quotationId)
      .eq("customer_id", auth.userId)
      .eq("status", "confirmed_sale")
      .maybeSingle<{ id: string; business_id: string; customer_id: string; status: string }>();

    if (!outcome) {
      throw new AppError(
        "Only confirmed purchases can be reviewed.",
        "INVALID_STATE",
        400
      );
    }

    const { error } = await admin.from("reviews").upsert(
      {
        transaction_outcome_id: outcome.id,
        business_id: outcome.business_id,
        customer_id: auth.userId,
        rating,
        comment: cleanComment || null,
        is_verified: true,
        is_published: true,
      },
      { onConflict: "transaction_outcome_id" }
    );

    if (error) throw new AppError(error.message, "DB_ERROR", 500);

    const { data: biz } = await admin
      .from("businesses")
      .select("owner_profile_id, name, slug")
      .eq("id", outcome.business_id)
      .maybeSingle<{ owner_profile_id: string; name: string; slug: string }>();

    if (biz?.owner_profile_id) {
      await notify({
        userId: biz.owner_profile_id,
        eventType: "NEW_REVIEW",
        title: `New ${rating}-star verified review`,
        body: cleanComment
          ? `A customer rated ${biz.name} ${rating}/5: "${cleanComment}"`
          : `A customer rated ${biz.name} ${rating}/5 after confirming delivery.`,
        actionUrl: `/businesses/${biz.slug}`,
      });
    }

    revalidatePath(`/app/customer/offers/${params.quotationId}`);
    revalidatePath("/app/customer/offers");
    if (biz?.slug) revalidatePath(`/businesses/${biz.slug}`);
    revalidatePath("/businesses");
    return { ok: true, data: undefined };
  } catch (err) {
    return toActionError(err);
  }
}
