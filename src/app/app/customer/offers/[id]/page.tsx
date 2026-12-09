import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/modules/auth/session";

export default async function CustomerOfferDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireRole(["customer"]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("quotations")
    .select("request_id")
    .eq("id", id)
    .single();

  if (data?.request_id) {
    redirect(`/app/customer/requests/${data.request_id}`);
  }
  redirect("/app/customer/offers");
}
