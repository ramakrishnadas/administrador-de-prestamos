import { Prestamo } from "@/app/lib/defintions";
import { toTitleCaseWord } from "@/app/lib/helpers";
import {
  handleApiError,
  HttpError,
  parseJsonBody,
  parseOptionalPositiveInt,
  parsePositiveInt,
  requireAuth,
  requireAuthUser,
} from "@/app/lib/server/apiUtils";
import { logAudit } from "@/app/lib/server/auditLog";
import {
  parseDiasPagoParam,
  parseIntermediarioCommission,
  round2,
} from "@/app/lib/server/commissionUtils";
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
      SELECT
        p.*,
        lp.ultimo_pago,
        c.nombre_completo AS cliente_nombre,
        tp.nombre AS tipo_prestamo_nombre
      FROM prestamo p
      LEFT JOIN cliente c ON c.id = p.id_cliente
      LEFT JOIN tipo_prestamo tp ON tp.id = p.id_tipo_prestamo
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
  const auth = await requireAuthUser();
  if (!auth.ok) return auth.response;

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
      dias_pago?: unknown;
      tipo_comision_intermediario?: unknown;
      valor_comision_intermediario?: unknown;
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
      dias_pago,
      tipo_comision_intermediario,
      valor_comision_intermediario,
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

    const montoNum = round2(parseFloat(String(monto ?? "")));
    const saldoNum = round2(parseFloat(String(saldo ?? monto ?? "")));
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

    const commission = parseIntermediarioCommission(
      intermediarioRes.value,
      tipo_comision_intermediario,
      valor_comision_intermediario
    );
    const diasPagoNormalized = parseDiasPagoParam(
      normalizedPeriodicidad,
      dias_pago
    );

    const fechaInicio =
      typeof fecha_inicio === "string" && fecha_inicio.trim() !== ""
        ? fecha_inicio
        : new Date().toISOString().split("T")[0];
    const fechaFin =
      typeof fecha_fin === "string" && fecha_fin.trim() !== ""
        ? fecha_fin
        : null;
    const periodicidadTitleCase = toTitleCaseWord(normalizedPeriodicidad);

    // Pre-validate investors before opening transaction
    const normalizedInvestors: {
      invId: number;
      montoInv: number;
      ganInv: number;
      ganAdm: number;
    }[] = [];

    if (Array.isArray(inversionistas) && inversionistas.length > 0) {
      const seen = new Set<number>();
      for (const inv of inversionistas) {
        const invId = parsePositiveInt(inv.id_inversionista);
        const montoInv = round2(parseFloat(String(inv.monto_invertido)));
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
          return NextResponse.json(
            { error: "Datos de inversionista inválidos" },
            { status: 400 }
          );
        }
        if (seen.has(invId)) {
          return NextResponse.json(
            { error: "No se puede repetir el mismo inversionista en un préstamo" },
            { status: 400 }
          );
        }
        seen.add(invId);
        normalizedInvestors.push({ invId, montoInv, ganInv, ganAdm });
      }
      normalizedInvestors.sort((a, b) => a.invId - b.invId);
    }

    await client.sql`BEGIN`;

    try {
      // Lock investors & verify available balance before creating loan
      for (const inv of normalizedInvestors) {
        const invRes = await client.sql<{
          id: number;
          nombre_completo: string;
          saldo: string;
        }>`
          SELECT id, nombre_completo, saldo
          FROM inversionista
          WHERE id = ${inv.invId}
          FOR UPDATE;
        `;

        if (invRes.rows.length === 0) {
          throw new HttpError(404, `Inversionista #${inv.invId} no encontrado`);
        }

        const saldoDisponible =
          parseFloat(String(invRes.rows[0].saldo ?? "0")) || 0;
        if (saldoDisponible + 0.001 < inv.montoInv) {
          throw new HttpError(
            400,
            `Saldo insuficiente para ${invRes.rows[0].nombre_completo}: disponible $${saldoDisponible.toFixed(2)}, requerido $${inv.montoInv.toFixed(2)}.`
          );
        }
      }

      const data = await client.sql<Prestamo>`
        INSERT INTO prestamo (
          id_cliente, id_tipo_prestamo, id_intermediario, id_aval,
          monto, tasa_interes, periodicidad, plazo, saldo, fecha_inicio, fecha_fin,
          dias_pago, tipo_comision_intermediario, valor_comision_intermediario
        )
        VALUES (
          ${clienteId}, ${tipoPrestamoId}, ${intermediarioRes.value}, ${avalRes.value},
          ${montoNum}, ${tasaPercent / 100}, ${periodicidadTitleCase}, ${plazoNum},
          ${saldoNum}, ${fechaInicio}, ${fechaFin},
          ${diasPagoNormalized}, ${commission.tipo}, ${commission.valor}
        )
        RETURNING *;
      `;

      const createdPrestamo = data.rows[0];

      // Deduct available balance, insert prestamo_inversionista with saldo_invertido, log movement
      for (const inv of normalizedInvestors) {
        await client.sql`
          UPDATE inversionista
          SET saldo = GREATEST(0, saldo - ${inv.montoInv}), updated_at = now()
          WHERE id = ${inv.invId};
        `;

        await client.sql`
          INSERT INTO prestamo_inversionista (
            id_prestamo, id_inversionista, monto_invertido, saldo_invertido,
            ganancia_inversionista, ganancia_administrador
          )
          VALUES (
            ${createdPrestamo.id}, ${inv.invId}, ${inv.montoInv}, ${inv.montoInv},
            ${inv.ganInv}, ${inv.ganAdm}
          );
        `;

        await client.sql`
          INSERT INTO movimiento_inversionista (
            id_inversionista, id_prestamo, tipo, monto, fecha, notas
          )
          VALUES (
            ${inv.invId}, ${createdPrestamo.id}, 'inversion_prestamo', ${inv.montoInv},
            ${fechaInicio}, ${`Inversión en préstamo #${createdPrestamo.id}`}
          );
        `;
      }

      // One-time intermediary commission at origination (monto_fijo / porcentaje_monto)
      if (
        intermediarioRes.value &&
        (commission.tipo === "monto_fijo" ||
          commission.tipo === "porcentaje_monto") &&
        commission.valor !== null
      ) {
        const comisionMonto =
          commission.tipo === "monto_fijo"
            ? round2(commission.valor)
            : round2(montoNum * commission.valor);

        if (comisionMonto > 0) {
          const notas =
            commission.tipo === "monto_fijo"
              ? `Comisión fija por originación de préstamo #${createdPrestamo.id}`
              : `Comisión ${(commission.valor * 100).toFixed(2)}% del monto de préstamo #${createdPrestamo.id}`;

          await client.sql`
            INSERT INTO pago_beneficiario (
              id_prestamo, id_pago, tipo_beneficiario,
              id_inversionista, id_intermediario,
              monto_capital, monto_ganancia, monto_total,
              estado, destino_capital, destino_ganancia, notas
            )
            VALUES (
              ${createdPrestamo.id}, NULL, 'intermediario',
              NULL, ${intermediarioRes.value},
              0.00, ${comisionMonto}, ${comisionMonto},
              'pendiente', 'no_aplica', NULL, ${notas}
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

      await logAudit(client, auth.user, {
        accion: "crear",
        entidad: "prestamo",
        entidad_id: createdPrestamo.id,
        descripcion: `Creó préstamo #${createdPrestamo.id} por $${montoNum.toFixed(2)} (${periodicidadTitleCase}, ${plazoNum || "Réditos"})`,
        detalles: {
          id_cliente: clienteId,
          monto: montoNum,
          tasa_interes: tasaPercent,
          periodicidad: periodicidadTitleCase,
          plazo: plazoNum,
          dias_pago: diasPagoNormalized,
          inversionistas: normalizedInvestors.length,
        },
      });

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
