import { NextResponse } from "next/server";
import { db, sql } from "@vercel/postgres";
import { CronogramaPagos } from "@/app/lib/defintions";
import {
  handleApiError,
  HttpError,
  parseJsonBody,
  parsePositiveInt,
  requireAuth,
} from "@/app/lib/server/apiUtils";
import { z } from "zod";

const scheduleItemSchema = z.object({
  numero_cuota: z.number().int().positive(),
  fecha_limite: z.string().min(1),
  saldo_capital_inicial: z.number().min(0),
  pago_capital: z.number().min(0),
  pago_interes: z.number().min(0),
  monto_cuota: z.number().min(0),
  saldo_capital_final: z.number().min(0),
  estado: z
    .enum(["pendiente", "pagado", "atrasado", "abonado", "cancelado"])
    .optional()
    .default("pendiente"),
});

const createCronogramaSchema = z.object({
  cronogramaPagos: z
    .array(scheduleItemSchema)
    .min(1, "El cronograma debe incluir al menos una cuota"),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id_prestamo: string }> }
) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const { id_prestamo } = await params;
    const prestamoId = parsePositiveInt(id_prestamo);
    if (!prestamoId) {
      return NextResponse.json(
        { error: "Invalid id_prestamo" },
        { status: 400 }
      );
    }

    const data = await sql<CronogramaPagos>`
      SELECT * FROM cronograma_pagos
      WHERE id_prestamo = ${prestamoId}
      ORDER BY numero_cuota ASC;
    `;

    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Cronograma-Pagos not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(data.rows);
  } catch (error) {
    return handleApiError(error, "Error fetching Cronograma-Pagos");
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id_prestamo: string }> }
) {
  const authError = await requireAuth();
  if (authError) return authError;

  const client = await db.connect();

  try {
    const { id_prestamo } = await params;
    const prestamoId = parsePositiveInt(id_prestamo);
    if (!prestamoId) {
      return NextResponse.json(
        { error: "Invalid id_prestamo" },
        { status: 400 }
      );
    }

    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const validation = createCronogramaSchema.safeParse(parsedBody.data);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || "Cronograma inválido" },
        { status: 400 }
      );
    }

    const { cronogramaPagos } = validation.data;
    const insertedRows = [];

    await client.sql`BEGIN`;

    try {
      const existing = await client.sql`
        SELECT id FROM prestamo WHERE id = ${prestamoId} FOR UPDATE;
      `;
      if (existing.rows.length === 0) {
        throw new HttpError(404, "Préstamo no encontrado");
      }

      for (const pago of cronogramaPagos) {
        const result = await client.sql`
          INSERT INTO cronograma_pagos (
            id_prestamo, numero_cuota, fecha_limite,
            saldo_capital_inicial, pago_capital, pago_interes,
            monto_cuota, saldo_capital_final, estado
          )
          VALUES (
            ${prestamoId},
            ${pago.numero_cuota},
            ${pago.fecha_limite},
            ${pago.saldo_capital_inicial},
            ${pago.pago_capital},
            ${pago.pago_interes},
            ${pago.monto_cuota},
            ${pago.saldo_capital_final},
            ${pago.estado}
          )
          RETURNING *;
        `;
        insertedRows.push(result.rows[0]);
      }

      await client.sql`COMMIT`;
      return NextResponse.json(insertedRows, { status: 201 });
    } catch (err) {
      try {
        await client.sql`ROLLBACK`;
      } catch {
        // Ignore rollback errors
      }
      throw err;
    }
  } catch (error) {
    return handleApiError(error, "Error creando Cronograma-Pagos");
  } finally {
    client.release();
  }
}
