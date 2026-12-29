import { NextResponse } from "next/server";
import { sql } from "@vercel/postgres";
import { AuditLogEntry } from "@/app/lib/defintions";
import {
  handleApiError,
  parsePositiveInt,
  requireAuth,
} from "@/app/lib/server/apiUtils";

export async function GET(request: Request) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const url = new URL(request.url);
    const idUsuarioParam = url.searchParams.get("id_usuario");
    const entidadParam = url.searchParams.get("entidad")?.trim() || null;
    const accionParam = url.searchParams.get("accion")?.trim() || null;
    const limitParam = url.searchParams.get("limit");

    const idUsuario = idUsuarioParam ? parsePositiveInt(idUsuarioParam) : null;
    if (idUsuarioParam && !idUsuario) {
      return NextResponse.json(
        { error: "Parámetro id_usuario inválido" },
        { status: 400 }
      );
    }

    const parsedLimit = limitParam ? parsePositiveInt(limitParam) : 250;
    const safeLimit = Math.min(Math.max(parsedLimit ?? 250, 1), 500);

    const data = await sql<AuditLogEntry>`
      SELECT
        id,
        id_usuario,
        usuario_nombre,
        usuario_email,
        accion,
        entidad,
        entidad_id,
        descripcion,
        detalles,
        created_at
      FROM audit_log
      WHERE (${idUsuario}::int IS NULL OR id_usuario = ${idUsuario})
        AND (${entidadParam}::text IS NULL OR entidad = ${entidadParam})
        AND (${accionParam}::text IS NULL OR accion = ${accionParam})
      ORDER BY created_at DESC, id DESC
      LIMIT ${safeLimit};
    `;

    return NextResponse.json(data.rows);
  } catch (error) {
    return handleApiError(error, "Error al obtener bitácora de actividad");
  }
}
