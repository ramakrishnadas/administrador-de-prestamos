import { Inversionista } from "@/app/lib/defintions";
import {
  handleApiError,
  parseJsonBody,
  requireAuth,
  requireAuthUser,
} from "@/app/lib/server/apiUtils";
import { logAudit } from "@/app/lib/server/auditLog";
import { db, sql } from "@vercel/postgres";
import { NextResponse } from "next/server";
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

export async function GET() {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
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
      ORDER BY i.id ASC;
    `;
    return NextResponse.json(data.rows);
  } catch (error) {
    return handleApiError(error, "Error fetching inversionista");
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthUser();
  if (!auth.ok) return auth.response;

  const client = await db.connect();

  try {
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
      fecha_registro && fecha_registro.trim() !== ""
        ? fecha_registro
        : new Date().toISOString().split("T")[0];
    const saldoRounded = Math.round(saldo * 100) / 100;

    await client.sql`BEGIN`;
    try {
      const data = await client.sql<Inversionista>`
        INSERT INTO inversionista (nombre_completo, email, fecha_registro, saldo)
        VALUES (${nombre_completo}, ${normalizedEmail}, ${fechaRegistro}, ${saldoRounded})
        RETURNING id, nombre_completo, email, fecha_registro, saldo, created_at, updated_at;
      `;

      const created = data.rows[0];

      if (saldoRounded > 0) {
        await client.sql`
          INSERT INTO movimiento_inversionista (
            id_inversionista, tipo, monto, fecha, notas
          )
          VALUES (
            ${created.id},
            'deposito',
            ${saldoRounded},
            ${fechaRegistro},
            'Depósito inicial al registrar inversionista'
          );
        `;
      }

      await logAudit(client, auth.user, {
        accion: "crear",
        entidad: "inversionista",
        entidad_id: created.id,
        descripcion: `Creó inversionista ${nombre_completo} (Saldo inicial: $${saldoRounded.toFixed(2)})`,
        detalles: { email: normalizedEmail, saldo: saldoRounded },
      });

      await client.sql`COMMIT`;
      return NextResponse.json(created, { status: 201 });
    } catch (err) {
      try {
        await client.sql`ROLLBACK`;
      } catch {
        // ignore rollback error
      }
      throw err;
    }
  } catch (error) {
    return handleApiError(error, "Error creating inversionista");
  } finally {
    client.release();
  }
}
