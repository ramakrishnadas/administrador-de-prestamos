import { NextResponse } from "next/server";
import { db, sql } from "@vercel/postgres";
import { Inversionista } from "@/app/lib/defintions";
import {
  handleApiError,
  HttpError,
  parseJsonBody,
  parsePositiveInt,
  requireAuth,
  requireAuthUser,
} from "@/app/lib/server/apiUtils";
import { logAudit } from "@/app/lib/server/auditLog";
import { z } from "zod";

const inversionistaSchema = z.object({
  nombre_completo: z.string().trim().min(1, "El nombre completo es obligatorio"),
  email: z
    .string()
    .trim()
    .email("Email inválido")
    .optional()
    .nullable()
    .or(z.literal("")),
  fecha_registro: z.string().optional().nullable(),
  saldo: z
    .union([z.number(), z.string()])
    .optional()
    .nullable()
    .transform((val) => {
      if (val === null || val === undefined || val === "") return 0;
      return typeof val === "number" ? val : parseFloat(val);
    })
    .refine((val) => !isNaN(val) && val >= 0, "Saldo inválido"),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const { id } = await params;
    const parsedId = parsePositiveInt(id);
    if (!parsedId) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    const data = await sql<Inversionista>`
      SELECT
        i.*,
        v.saldo_disponible,
        v.capital_invertido,
        v.balance_total,
        v.pendiente_por_liquidar,
        v.ganancias_pagadas,
        v.ganancias_reinvertidas,
        v.total_depositado,
        v.total_retirado
      FROM inversionista i
      LEFT JOIN v_resumen_inversionista v ON v.id = i.id
      WHERE i.id = ${parsedId};
    `;

    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Inversionista not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(data.rows[0]);
  } catch (error) {
    return handleApiError(error, "Error fetching inversionista");
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthUser();
  if (!auth.ok) return auth.response;

  const client = await db.connect();

  try {
    const { id } = await params;
    const parsedId = parsePositiveInt(id);
    if (!parsedId) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const validation = inversionistaSchema.safeParse(parsedBody.data);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || "Datos inválidos" },
        { status: 400 }
      );
    }

    const { nombre_completo, email, fecha_registro, saldo } = validation.data;
    const normalizedEmail = email && email.trim() !== "" ? email.trim() : null;
    const fechaRegistro =
      fecha_registro && fecha_registro.trim() !== "" ? fecha_registro : null;
    const saldoRounded = Math.round(saldo * 100) / 100;

    await client.sql`BEGIN`;
    try {
      const existing = await client.sql<{ saldo: string }>`
        SELECT saldo FROM inversionista WHERE id = ${parsedId} FOR UPDATE;
      `;

      if (existing.rows.length === 0) {
        throw new HttpError(404, "Inversionista not found");
      }

      const prevSaldo = parseFloat(String(existing.rows[0].saldo ?? "0")) || 0;
      const diff = Math.round((saldoRounded - prevSaldo) * 100) / 100;

      const data = await client.sql<Inversionista>`
        UPDATE inversionista
        SET nombre_completo = ${nombre_completo},
            email = ${normalizedEmail},
            fecha_registro = COALESCE(${fechaRegistro}, fecha_registro),
            saldo = ${saldoRounded},
            updated_at = now()
        WHERE id = ${parsedId}
        RETURNING id, nombre_completo, email, fecha_registro, saldo, created_at, updated_at;
      `;

      if (Math.abs(diff) >= 0.01) {
        const today = new Date().toISOString().split("T")[0];
        await client.sql`
          INSERT INTO movimiento_inversionista (
            id_inversionista, tipo, monto, fecha, notas
          )
          VALUES (
            ${parsedId},
            'ajuste',
            ${diff},
            ${today},
            'Ajuste manual de saldo desde edición de inversionista'
          );
        `;
      }

      await logAudit(client, auth.user, {
        accion: "editar",
        entidad: "inversionista",
        entidad_id: parsedId,
        descripcion: `Editó inversionista ${nombre_completo} (Saldo: $${saldoRounded.toFixed(2)})`,
        detalles: { email: normalizedEmail, saldo_anterior: prevSaldo, saldo_nuevo: saldoRounded },
      });

      await client.sql`COMMIT`;
      return NextResponse.json(data.rows[0]);
    } catch (err) {
      try {
        await client.sql`ROLLBACK`;
      } catch {
        // ignore rollback error
      }
      throw err;
    }
  } catch (error) {
    return handleApiError(error, "Error updating inversionista");
  } finally {
    client.release();
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthUser();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const parsedId = parsePositiveInt(id);
    if (!parsedId) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    const data = await sql<{ id: number; nombre_completo: string }>`
      DELETE FROM inversionista WHERE id = ${parsedId} RETURNING id, nombre_completo;
    `;
    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Inversionista not found" },
        { status: 404 }
      );
    }

    await logAudit(null, auth.user, {
      accion: "eliminar",
      entidad: "inversionista",
      entidad_id: parsedId,
      descripcion: `Eliminó inversionista ${data.rows[0].nombre_completo}`,
    });

    return NextResponse.json({ message: "Inversionista deleted successfully" });
  } catch (error) {
    return handleApiError(error, "Error deleting inversionista");
  }
}
