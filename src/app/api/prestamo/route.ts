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
import { db, sql } from "@vercel/postgres";
import { NextResponse } from "next/server";

const ALLOWED_FREQUENCIES = new Set(["semanal", "quincenal", "mensual"]);

type InversionistaPayload = {
  id_inversionista: number | string;
  monto_invertido: number | string;
  ganancia_inversionista: number | string;
  ganancia_administrador: number | string;
};

type CronogramaPayload = {
  numero_cuota: number;
  fecha_limite: string;
  saldo_capital_inicial: number;
  pago_capital: number;
  pago_interes: number;
  monto_cuota: number;
  saldo_capital_final: number;
  estado?: string;
};

export async function GET() {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const data = await sql<Prestamo>`
      SELECT p.*, lp.ultimo_pago
      FROM prestamo p
      LEFT JOIN (
        SELECT id_prestamo, MAX(fecha) AS ultimo_pago
        FROM pago
        GROUP BY id_prestamo
      ) lp ON lp.id_prestamo = p.id
      ORDER BY p.id ASC;
    `;
    return NextResponse.json(data.rows);
  } catch (error) {
    return handleApiError(error, "Error fetching prestamo");
  }
}

export async function POST(request: Request) {
  const authError = await requireAuth();
  if (authError) return authError;

  const client = await db.connect();

  try {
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
      cronogramaPagos?: CronogramaPayload[];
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
      cronogramaPagos,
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
    const saldoNum = parseFloat(String(saldo ?? monto ?? ""));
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
        INSERT INTO prestamo (
          id_cliente, id_tipo_prestamo, id_intermediario, id_aval,
          monto, tasa_interes, periodicidad, plazo, saldo, fecha_inicio, fecha_fin
        )
        VALUES (
          ${clienteId}, ${tipoPrestamoId}, ${intermediarioRes.value}, ${avalRes.value},
          ${montoNum}, ${tasaPercent / 100}, ${periodicidadTitleCase}, ${plazoNum},
          ${saldoNum}, ${fechaInicio}, ${fechaFin}
        )
        RETURNING id, id_cliente, id_tipo_prestamo, id_intermediario, id_aval, monto, tasa_interes, periodicidad, plazo, saldo, fecha_inicio, fecha_fin;
      `;

      const createdPrestamo = data.rows[0];

      if (Array.isArray(inversionistas) && inversionistas.length > 0) {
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
              ${createdPrestamo.id}, ${invId}, ${montoInv}, ${ganInv}, ${ganAdm}
            );
          `;
        }
      }

      if (Array.isArray(cronogramaPagos) && cronogramaPagos.length > 0) {
        for (const pago of cronogramaPagos) {
          const cuotaNum = parsePositiveInt(pago.numero_cuota);
          if (
            !cuotaNum ||
            !pago.fecha_limite ||
            pago.saldo_capital_inicial === undefined ||
            pago.pago_capital === undefined ||
            pago.pago_interes === undefined ||
            pago.monto_cuota === undefined ||
            pago.saldo_capital_final === undefined
          ) {
            throw new HttpError(
              400,
              "Campos obligatorios faltantes en el cronograma de pagos"
            );
          }

          await client.sql`
            INSERT INTO cronograma_pagos (
              id_prestamo, numero_cuota, fecha_limite,
              saldo_capital_inicial, pago_capital, pago_interes,
              monto_cuota, saldo_capital_final, estado
            )
            VALUES (
              ${createdPrestamo.id}, ${cuotaNum}, ${pago.fecha_limite},
              ${pago.saldo_capital_inicial}, ${pago.pago_capital}, ${pago.pago_interes},
              ${pago.monto_cuota}, ${pago.saldo_capital_final}, ${pago.estado ?? "pendiente"}
            );
          `;
        }
      }

      await client.sql`COMMIT`;

      return NextResponse.json({ prestamo: createdPrestamo }, { status: 201 });
    } catch (err) {
      try {
        await client.sql`ROLLBACK`;
      } catch {
        // Ignore rollback errors
      }
      throw err;
    }
  } catch (error) {
    return handleApiError(error, "Error creating prestamo");
  } finally {
    client.release();
  }
}
