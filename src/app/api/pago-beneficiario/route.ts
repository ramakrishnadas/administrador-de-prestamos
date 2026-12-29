import { NextResponse } from "next/server";
import { sql } from "@vercel/postgres";
import { PagoBeneficiario } from "@/app/lib/defintions";
import {
  handleApiError,
  parsePositiveInt,
  requireAuth,
} from "@/app/lib/server/apiUtils";

const ALLOWED_ESTADOS = new Set([
  "pendiente",
  "pagado",
  "reinvirtio",
  "mixto",
  "cancelado",
  "liquidados",
]);
const ALLOWED_TIPOS = new Set(["inversionista", "intermediario"]);

export async function GET(request: Request) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const url = new URL(request.url);
    const estadoParam = url.searchParams.get("estado")?.trim() || null;
    const tipoParam = url.searchParams.get("tipo_beneficiario")?.trim() || null;
    const idInvParam = url.searchParams.get("id_inversionista");
    const idInterParam = url.searchParams.get("id_intermediario");
    const idPrestamoParam = url.searchParams.get("id_prestamo");
    const limitParam = url.searchParams.get("limit");

    if (estadoParam && !ALLOWED_ESTADOS.has(estadoParam)) {
      return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
    }
    if (tipoParam && !ALLOWED_TIPOS.has(tipoParam)) {
      return NextResponse.json(
        { error: "Tipo de beneficiario inválido" },
        { status: 400 }
      );
    }

    const idInv = idInvParam ? parsePositiveInt(idInvParam) : null;
    const idInter = idInterParam ? parsePositiveInt(idInterParam) : null;
    const idPrestamo = idPrestamoParam ? parsePositiveInt(idPrestamoParam) : null;
    const parsedLimit = limitParam ? parsePositiveInt(limitParam) : null;

    if (
      (idInvParam && !idInv) ||
      (idInterParam && !idInter) ||
      (idPrestamoParam && !idPrestamo) ||
      (limitParam && !parsedLimit)
    ) {
      return NextResponse.json(
        { error: "Parámetro de filtro inválido" },
        { status: 400 }
      );
    }

    const safeLimit = parsedLimit ? Math.min(parsedLimit, 5000) : 2000;

    const data = await sql<PagoBeneficiario>`
      SELECT
        pb.*,
        COALESCE(inv.nombre_completo, inter.nombre_completo) AS beneficiario_nombre,
        c.nombre_completo AS cliente_nombre,
        tp.nombre AS tipo_prestamo_nombre,
        pg.fecha AS pago_fecha,
        cp.numero_cuota
      FROM pago_beneficiario pb
      LEFT JOIN inversionista inv ON inv.id = pb.id_inversionista
      LEFT JOIN intermediario inter ON inter.id = pb.id_intermediario
      INNER JOIN prestamo p ON p.id = pb.id_prestamo
      INNER JOIN cliente c ON c.id = p.id_cliente
      LEFT JOIN tipo_prestamo tp ON tp.id = p.id_tipo_prestamo
      LEFT JOIN pago pg ON pg.id = pb.id_pago
      LEFT JOIN cronograma_pagos cp ON cp.id_pago = pb.id_pago
      WHERE (
        ${estadoParam}::text IS NULL
        OR (${estadoParam} = 'liquidados' AND pb.estado IN ('pagado', 'reinvirtio', 'mixto'))
        OR pb.estado = ${estadoParam}
      )
      AND (${tipoParam}::text IS NULL OR pb.tipo_beneficiario = ${tipoParam})
      AND (${idInv}::int IS NULL OR pb.id_inversionista = ${idInv})
      AND (${idInter}::int IS NULL OR pb.id_intermediario = ${idInter})
      AND (${idPrestamo}::int IS NULL OR pb.id_prestamo = ${idPrestamo})
      ORDER BY
        CASE WHEN pb.estado = 'pendiente' THEN 0 ELSE 1 END ASC,
        pb.created_at DESC,
        pb.id DESC
      LIMIT ${safeLimit};
    `;

    return NextResponse.json(data.rows);
  } catch (error) {
    return handleApiError(error, "Error al obtener liquidaciones");
  }
}
