import { NextResponse } from "next/server";
import { db } from "@vercel/postgres";
import { updateReditosFutureSchedule } from "@/app/lib/server/reditosSchedule";
import {
  handleApiError,
  HttpError,
  parseJsonBody,
  parsePositiveInt,
  requireAuthUser,
} from "@/app/lib/server/apiUtils";
import { logAudit } from "@/app/lib/server/auditLog";
import { round2 } from "@/app/lib/server/commissionUtils";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id_prestamo: string }> }
) {
  const auth = await requireAuthUser();
  if (!auth.ok) return auth.response;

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

    const parsedBody = await parseJsonBody<{
      numero_cuota?: unknown;
      metodo_de_pago?: unknown;
      monto_capital?: unknown;
      monto_interes?: unknown;
      monto_total?: unknown;
      fecha?: unknown;
    }>(request);
    if (!parsedBody.ok) return parsedBody.response;

    const {
      numero_cuota,
      metodo_de_pago,
      monto_capital,
      monto_interes,
      monto_total,
      fecha,
    } = parsedBody.data;

    const cuotaNum = parsePositiveInt(numero_cuota);
    const metodo = String(metodo_de_pago ?? "").trim();
    const fechaStr = String(fecha ?? "").trim();
    const montoCapitalNum = round2(parseFloat(String(monto_capital ?? "")));
    const montoInteresNum = round2(parseFloat(String(monto_interes ?? "")));
    const montoTotalNum = round2(parseFloat(String(monto_total ?? "")));

    if (
      !cuotaNum ||
      !metodo ||
      !fechaStr ||
      isNaN(montoCapitalNum) ||
      isNaN(montoInteresNum) ||
      isNaN(montoTotalNum)
    ) {
      return NextResponse.json(
        { error: "Campos obligatorios vacíos o inválidos" },
        { status: 400 }
      );
    }

    if (montoCapitalNum < 0 || montoInteresNum < 0 || montoTotalNum <= 0) {
      return NextResponse.json(
        { error: "Los montos del pago deben ser válidos y positivos" },
        { status: 400 }
      );
    }

    await client.sql`BEGIN`;

    try {
      const datosPrestamo = await client.sql<{
        id_tipo_prestamo: number;
        id_intermediario: number | null;
        saldo: string;
        tipo_comision_intermediario: string | null;
        valor_comision_intermediario: string | null;
        tipo_prestamo_nombre: string | null;
      }>`
        SELECT
          p.id_tipo_prestamo,
          p.id_intermediario,
          p.saldo,
          p.tipo_comision_intermediario,
          p.valor_comision_intermediario,
          tp.nombre AS tipo_prestamo_nombre
        FROM prestamo p
        LEFT JOIN tipo_prestamo tp ON p.id_tipo_prestamo = tp.id
        WHERE p.id = ${prestamoId}
        FOR UPDATE OF p;
      `;

      if (datosPrestamo.rows.length === 0) {
        throw new HttpError(404, "Préstamo no encontrado");
      }

      const {
        id_intermediario: idIntermediario,
        tipo_prestamo_nombre,
        saldo: saldoActualRaw,
        tipo_comision_intermediario: tipoComision,
        valor_comision_intermediario: valorComisionRaw,
      } = datosPrestamo.rows[0];
      const saldoActual = round2(parseFloat(String(saldoActualRaw ?? "0")));

      const cuotaResult = await client.sql`
        SELECT id, estado
        FROM cronograma_pagos
        WHERE id_prestamo = ${prestamoId} AND numero_cuota = ${cuotaNum}
        FOR UPDATE;
      `;

      if (cuotaResult.rows.length === 0) {
        throw new HttpError(404, "Cuota no encontrada en el cronograma");
      }

      if (cuotaResult.rows[0].estado !== "pendiente") {
        throw new HttpError(
          409,
          "Esta cuota ya fue pagada o cancelada anteriormente"
        );
      }

      if (montoCapitalNum > saldoActual + 0.01) {
        throw new HttpError(
          400,
          `El abono a capital ($${montoCapitalNum.toFixed(2)}) no puede superar el saldo pendiente ($${saldoActual.toFixed(2)})`
        );
      }

      const effectiveCapital = round2(Math.min(montoCapitalNum, saldoActual));

      const paymentResult = await client.sql`
        INSERT INTO pago (id_prestamo, metodo_de_pago, monto_total, fecha, monto_capital, monto_interes)
        VALUES (${prestamoId}, ${metodo}, ${montoTotalNum}, ${fechaStr}, ${effectiveCapital}, ${montoInteresNum})
        RETURNING *;
      `;
      const createdPagoId = Number(paymentResult.rows[0].id);

      if (effectiveCapital > 0) {
        await client.sql`
          UPDATE prestamo
          SET saldo = GREATEST(0, saldo - ${effectiveCapital}), updated_at = now()
          WHERE id = ${prestamoId};
        `;
      }

      await client.sql`
        UPDATE cronograma_pagos
        SET estado = 'pagado', id_pago = ${createdPagoId}
        WHERE id = ${cuotaResult.rows[0].id};
      `;

      // =========================================================================
      // Generate 1-to-1 pending beneficiary payouts & reduce investor saldo_invertido
      // =========================================================================
      const isFirstInstallmentIntermediaryTakeAll =
        Boolean(idIntermediario) &&
        tipoComision === "primera_cuota_interes" &&
        cuotaNum === 1;

      // 1. Intermediary commission on this client payment
      if (idIntermediario && montoInteresNum > 0) {
        if (isFirstInstallmentIntermediaryTakeAll) {
          await client.sql`
            INSERT INTO pago_beneficiario (
              id_prestamo, id_pago, tipo_beneficiario,
              id_inversionista, id_intermediario,
              monto_capital, monto_ganancia, monto_total,
              estado, destino_capital, destino_ganancia, notas
            )
            VALUES (
              ${prestamoId}, ${createdPagoId}, 'intermediario',
              NULL, ${idIntermediario},
              0.00, ${montoInteresNum}, ${montoInteresNum},
              'pendiente', 'no_aplica', NULL,
              ${`Comisión primera cuota de interés (Cuota #${cuotaNum})`}
            );
          `;
        } else if (tipoComision === "porcentaje_interes") {
          const pct = parseFloat(String(valorComisionRaw ?? "0")) || 0;
          const comision = round2(montoInteresNum * pct);
          if (comision > 0) {
            await client.sql`
              INSERT INTO pago_beneficiario (
                id_prestamo, id_pago, tipo_beneficiario,
                id_inversionista, id_intermediario,
                monto_capital, monto_ganancia, monto_total,
                estado, destino_capital, destino_ganancia, notas
              )
              VALUES (
                ${prestamoId}, ${createdPagoId}, 'intermediario',
                NULL, ${idIntermediario},
                0.00, ${comision}, ${comision},
                'pendiente', 'no_aplica', NULL,
                ${`Comisión ${parseFloat((pct * 100).toFixed(2))}% sobre interés (Cuota #${cuotaNum})`}
              );
            `;
          }
        }
      }

      // 2. Investor 1-to-1 payouts & saldo_invertido reduction
      const invRowsRes = await client.sql<{
        id_inversionista: number;
        monto_invertido: string;
        saldo_invertido: string;
        ganancia_inversionista: string;
      }>`
        SELECT id_inversionista, monto_invertido, saldo_invertido, ganancia_inversionista
        FROM prestamo_inversionista
        WHERE id_prestamo = ${prestamoId}
        ORDER BY id_inversionista ASC
        FOR UPDATE;
      `;

      const invRows = invRowsRes.rows;
      const totalOriginalMonto = invRows.reduce(
        (sum, r) => sum + (parseFloat(String(r.monto_invertido)) || 0),
        0
      );

      if (invRows.length > 0 && totalOriginalMonto > 0) {
        // Penny-exact capital allocation across investors
        let remainingCapCents = Math.round(effectiveCapital * 100);
        const capAllocations: number[] = invRows.map((row, idx) => {
          if (remainingCapCents <= 0) return 0;
          const montoInv = parseFloat(String(row.monto_invertido)) || 0;
          const saldoInvCents = Math.round(
            (parseFloat(String(row.saldo_invertido)) || 0) * 100
          );
          const rawShareCents =
            idx === invRows.length - 1
              ? remainingCapCents
              : Math.round((effectiveCapital * (montoInv / totalOriginalMonto)) * 100);
          const cappedCents = Math.min(
            Math.max(0, rawShareCents),
            remainingCapCents,
            saldoInvCents > 0 ? saldoInvCents : remainingCapCents
          );
          remainingCapCents -= cappedCents;
          return cappedCents / 100;
        });

        // If capping left a few cents, distribute to any investor with remaining saldo_invertido
        if (remainingCapCents > 0) {
          for (let i = 0; i < invRows.length && remainingCapCents > 0; i++) {
            const saldoInvCents = Math.round(
              (parseFloat(String(invRows[i].saldo_invertido)) || 0) * 100
            );
            const alreadyCents = Math.round(capAllocations[i] * 100);
            const headroom = Math.max(0, saldoInvCents - alreadyCents);
            if (headroom > 0) {
              const add = Math.min(headroom, remainingCapCents);
              capAllocations[i] = (alreadyCents + add) / 100;
              remainingCapCents -= add;
            }
          }
        }

        for (let i = 0; i < invRows.length; i++) {
          const row = invRows[i];
          const invCapital = round2(capAllocations[i]);
          const montoInv = parseFloat(String(row.monto_invertido)) || 0;
          const ganPct = parseFloat(String(row.ganancia_inversionista)) || 0;

          if (invCapital > 0) {
            await client.sql`
              UPDATE prestamo_inversionista
              SET saldo_invertido = GREATEST(0, saldo_invertido - ${invCapital})
              WHERE id_prestamo = ${prestamoId}
                AND id_inversionista = ${row.id_inversionista};
            `;
          }

          const invGanancia = isFirstInstallmentIntermediaryTakeAll
            ? 0
            : round2(montoInteresNum * (montoInv / totalOriginalMonto) * ganPct);
          const invTotal = round2(invCapital + invGanancia);

          if (invTotal > 0) {
            await client.sql`
              INSERT INTO pago_beneficiario (
                id_prestamo, id_pago, tipo_beneficiario,
                id_inversionista, id_intermediario,
                monto_capital, monto_ganancia, monto_total,
                estado, destino_capital, destino_ganancia, notas
              )
              VALUES (
                ${prestamoId}, ${createdPagoId}, 'inversionista',
                ${row.id_inversionista}, NULL,
                ${invCapital}, ${invGanancia}, ${invTotal},
                'pendiente',
                ${invCapital > 0 ? null : "no_aplica"},
                ${invGanancia > 0 ? null : "no_aplica"},
                ${`Cuota #${cuotaNum}`}
              );
            `;
          }
        }
      }

      if (tipo_prestamo_nombre === "Reditos") {
        if (effectiveCapital > 0) {
          await client.sql`
            UPDATE prestamo
            SET monto = GREATEST(0, monto - ${effectiveCapital}), updated_at = now()
            WHERE id = ${prestamoId};
          `;
        }

        const nuevoSaldoResult = await client.sql`
          SELECT saldo FROM prestamo WHERE id = ${prestamoId};
        `;
        const nuevoSaldo = parseFloat(
          String(nuevoSaldoResult.rows[0]?.saldo ?? "0")
        );

        if (nuevoSaldo > 0) {
          await updateReditosFutureSchedule(client, prestamoId);
        } else {
          await client.sql`
            UPDATE cronograma_pagos
            SET estado = 'cancelado'
            WHERE id_prestamo = ${prestamoId} AND estado = 'pendiente';
          `;
        }
      }

      await logAudit(client, auth.user, {
        accion: "registrar_pago",
        entidad: "pago",
        entidad_id: createdPagoId,
        descripcion: `Registró pago de cuota #${cuotaNum} ($${montoTotalNum.toFixed(2)}) en préstamo #${prestamoId}`,
        detalles: {
          id_prestamo: prestamoId,
          numero_cuota: cuotaNum,
          monto_total: montoTotalNum,
          monto_capital: effectiveCapital,
          monto_interes: montoInteresNum,
          metodo_de_pago: metodo,
          fecha: fechaStr,
        },
      });

      await client.sql`COMMIT`;

      return NextResponse.json(
        {
          message: "Pago registrado exitosamente",
          payment: paymentResult.rows[0],
        },
        { status: 201 }
      );
    } catch (err) {
      try {
        await client.sql`ROLLBACK`;
      } catch {
        // Ignore rollback errors
      }
      throw err;
    }
  } catch (error) {
    return handleApiError(error, "Error procesando pago");
  } finally {
    client.release();
  }
}
