import { NextResponse } from "next/server";
import { db, sql } from "@vercel/postgres";
import { Prestamo } from "@/app/lib/defintions";
import { toTitleCaseWord } from "@/app/lib/helpers";
import {
  handleApiError,
  HttpError,
  parseJsonBody,
  parseOptionalPositiveInt,
  parsePositiveInt,
  requireAuth,
} from "@/app/lib/server/apiUtils";

const ALLOWED_FREQUENCIES = new Set(["semanal", "quincenal", "mensual"]);

type InversionistaPayload = {
  id_inversionista: number | string;
  monto_invertido: number | string;
  ganancia_inversionista: number | string;
  ganancia_administrador: number | string;
};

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

    const data = await sql<Prestamo>`
      SELECT * FROM prestamo WHERE id = ${parsedId};
    `;

    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Prestamo not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(data.rows[0]);
  } catch (error) {
    return handleApiError(error, "Error fetching prestamo");
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authError = await requireAuth();
  if (authError) return authError;

  const client = await db.connect();

  try {
    const { id } = await params;
    const parsedId = parsePositiveInt(id);
    if (!parsedId) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    const parsedBody = await parseJsonBody<{
      id_cliente?: unknown;
      id_tipo_prestamo?: unknown;
      id_intermediario?: unknown;
      id_aval?: unknown;
      monto?: unknown;
      tasa_interes?: unknown;
      periodicidad?: unknown;
      plazo?: unknown;
      saldo?: unknown;
      fecha_inicio?: unknown;
      fecha_fin?: unknown;
      inversionistas?: InversionistaPayload[];
    }>(request);
    if (!parsedBody.ok) return parsedBody.response;

    const {
      id_cliente,
      id_tipo_prestamo,
      id_intermediario,
      id_aval,
      monto,
      tasa_interes,
      periodicidad,
      plazo,
      saldo,
      fecha_inicio,
      fecha_fin,
      inversionistas,
    } = parsedBody.data;

    const clienteId = parsePositiveInt(id_cliente);
    if (!clienteId) {
      return NextResponse.json({ error: "Invalid id_cliente" }, { status: 400 });
    }

    const tipoPrestamoId = parsePositiveInt(id_tipo_prestamo);
    if (!tipoPrestamoId) {
      return NextResponse.json(
        { error: "Invalid id_tipo_prestamo" },
        { status: 400 }
      );
    }

    const intermediarioRes = parseOptionalPositiveInt(id_intermediario);
    if (!intermediarioRes.valid) {
      return NextResponse.json(
        { error: "Invalid id_intermediario" },
        { status: 400 }
      );
    }

    const avalRes = parseOptionalPositiveInt(id_aval);
    if (!avalRes.valid) {
      return NextResponse.json({ error: "Invalid id_aval" }, { status: 400 });
    }

    const montoNum = parseFloat(String(monto ?? ""));
    const saldoNum = parseFloat(String(saldo ?? ""));
    const tasaPercent = parseFloat(String(tasa_interes ?? ""));
    const plazoNum = parseInt(String(plazo ?? "0"), 10);

    if (isNaN(montoNum) || montoNum <= 0) {
      return NextResponse.json(
        { error: "El monto debe ser mayor a 0" },
        { status: 400 }
      );
    }
    if (isNaN(saldoNum) || saldoNum < 0) {
      return NextResponse.json({ error: "Saldo inválido" }, { status: 400 });
    }
    if (isNaN(tasaPercent) || tasaPercent < 0 || tasaPercent >= 1000) {
      return NextResponse.json(
        { error: "Tasa de interés inválida" },
        { status: 400 }
      );
    }
    if (isNaN(plazoNum) || plazoNum < 0) {
      return NextResponse.json({ error: "Plazo inválido" }, { status: 400 });
    }

    const normalizedPeriodicidad = String(periodicidad ?? "")
      .trim()
      .toLowerCase();
    if (!ALLOWED_FREQUENCIES.has(normalizedPeriodicidad)) {
      return NextResponse.json(
        { error: "Periodicidad inválida (use semanal, quincenal o mensual)" },
        { status: 400 }
      );
    }

    const fechaInicio =
      typeof fecha_inicio === "string" && fecha_inicio.trim() !== ""
        ? fecha_inicio
        : new Date().toISOString().split("T")[0];
    const fechaFin =
      typeof fecha_fin === "string" && fecha_fin.trim() !== ""
        ? fecha_fin
        : null;
    const periodicidadTitleCase = toTitleCaseWord(normalizedPeriodicidad);

    await client.sql`BEGIN`;

    try {
      const data = await client.sql<Prestamo>`
        UPDATE prestamo
        SET id_cliente = ${clienteId},
            id_tipo_prestamo = ${tipoPrestamoId},
            id_intermediario = ${intermediarioRes.value},
            id_aval = ${avalRes.value},
            monto = ${montoNum},
            tasa_interes = ${tasaPercent / 100},
            periodicidad = ${periodicidadTitleCase},
            plazo = ${plazoNum},
            saldo = ${saldoNum},
            fecha_inicio = ${fechaInicio},
            fecha_fin = ${fechaFin},
            updated_at = now()
        WHERE id = ${parsedId}
        RETURNING id, id_cliente, id_tipo_prestamo, id_intermediario, id_aval, monto, tasa_interes, periodicidad, plazo, saldo, fecha_inicio, fecha_fin;
      `;

      if (data.rows.length === 0) {
        throw new HttpError(404, "Prestamo not found");
      }

      if (Array.isArray(inversionistas)) {
        await client.sql`
          DELETE FROM prestamo_inversionista WHERE id_prestamo = ${parsedId};
        `;

        for (const inv of inversionistas) {
          const invId = parsePositiveInt(inv.id_inversionista);
          const montoInv = parseFloat(String(inv.monto_invertido));
          const ganInv = parseFloat(String(inv.ganancia_inversionista));
          const ganAdm = parseFloat(String(inv.ganancia_administrador));

          if (
            !invId ||
            isNaN(montoInv) ||
            montoInv <= 0 ||
            isNaN(ganInv) ||
            ganInv < 0 ||
            isNaN(ganAdm) ||
            ganAdm < 0
          ) {
            throw new HttpError(400, "Datos de inversionista inválidos");
          }

          await client.sql`
            INSERT INTO prestamo_inversionista (
              id_prestamo, id_inversionista, monto_invertido,
              ganancia_inversionista, ganancia_administrador
            )
            VALUES (
              ${parsedId}, ${invId}, ${montoInv}, ${ganInv}, ${ganAdm}
            );
          `;
        }
      }

      await client.sql`COMMIT`;

      return NextResponse.json({ prestamo: data.rows[0] }, { status: 200 });
    } catch (err) {
      try {
        await client.sql`ROLLBACK`;
      } catch {
        // Ignore rollback errors
      }
      throw err;
    }
  } catch (error) {
    return handleApiError(error, "Error updating prestamo");
  } finally {
    client.release();
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authError = await requireAuth();
  if (authError) return authError;

  const client = await db.connect();

  try {
    const { id } = await params;
    const parsedId = parsePositiveInt(id);
    if (!parsedId) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    await client.sql`BEGIN`;

    try {
      const existing = await client.sql`
        SELECT id FROM prestamo WHERE id = ${parsedId} FOR UPDATE;
      `;
      if (existing.rows.length === 0) {
        throw new HttpError(404, "Prestamo not found");
      }

      await client.sql`DELETE FROM cronograma_pagos WHERE id_prestamo = ${parsedId};`;
      await client.sql`DELETE FROM pago WHERE id_prestamo = ${parsedId};`;
      await client.sql`DELETE FROM prestamo_inversionista WHERE id_prestamo = ${parsedId};`;
      await client.sql`DELETE FROM prestamo WHERE id = ${parsedId};`;

      await client.sql`COMMIT`;
      return NextResponse.json({ message: "Prestamo deleted successfully" });
    } catch (err) {
      try {
        await client.sql`ROLLBACK`;
      } catch {
        // Ignore rollback errors
      }
      throw err;
    }
  } catch (error) {
    return handleApiError(error, "Error deleting prestamo");
  } finally {
    client.release();
  }
}
