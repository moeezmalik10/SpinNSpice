import type { PrismaClient } from "@prisma/client";

export async function logAudit(
  db: PrismaClient,
  params: { actorId: string; action: string; entityType: string; entityId: string; details?: string }
) {
  return db.auditLog.create({
    data: {
      actorId: params.actorId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      details: params.details,
    },
  });
}
