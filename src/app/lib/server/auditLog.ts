import { sql, type VercelPoolClient } from "@vercel/postgres";
import type { AuditAccion, AuditEntidad } from "../defintions";
import type { AuthUser } from "./apiUtils";

export type AuditLogInput = {
  accion: AuditAccion;
  entidad: AuditEntidad;
  entidad_id?: number | null;
  descripcion: string;
  detalles?: Record<string, unknown> | null;
};

/**
 * Appends an immutable admin audit log entry.
 * Pass the active transaction `client` when inside a BEGIN/COMMIT block so
 * the log entry rolls back if the operation fails; pass `null` otherwise.
 */
export async function logAudit(
  client: VercelPoolClient | null,
  user: AuthUser,
  input: AuditLogInput
): Promise<void> {
  const detallesJson =
    input.detalles !== undefined && input.detalles !== null
      ? JSON.stringify(input.detalles)
      : null;

  if (client) {
    await client.sql`
      INSERT INTO audit_log (
        id_usuario, usuario_nombre, usuario_email,
        accion, entidad, entidad_id, descripcion, detalles
      )
      VALUES (
        ${user.id},
        ${user.nombre},
        ${user.email},
        ${input.accion},
        ${input.entidad},
        ${input.entidad_id ?? null},
        ${input.descripcion},
        ${detallesJson}::jsonb
      );
    `;
  } else {
    await sql`
      INSERT INTO audit_log (
        id_usuario, usuario_nombre, usuario_email,
        accion, entidad, entidad_id, descripcion, detalles
      )
      VALUES (
        ${user.id},
        ${user.nombre},
        ${user.email},
        ${input.accion},
        ${input.entidad},
        ${input.entidad_id ?? null},
        ${input.descripcion},
        ${detallesJson}::jsonb
      );
    `;
  }
}
