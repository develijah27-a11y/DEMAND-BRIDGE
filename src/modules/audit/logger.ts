import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/types/database";

export async function writeAuditLog(params: {
  actorId?: string | null;
  actorRole?: UserRole | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  isSensitive?: boolean;
  details?: Record<string, unknown>;
}) {
  const admin = createAdminClient();
  await admin.from("audit_logs").insert({
    actor_id: params.actorId ?? null,
    actor_role: params.actorRole ?? null,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId ?? null,
    is_sensitive: params.isSensitive ?? false,
    details: params.details ?? {},
  });
}
