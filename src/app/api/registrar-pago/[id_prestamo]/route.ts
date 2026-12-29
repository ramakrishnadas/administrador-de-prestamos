import { NextResponse } from "next/server";
import { db } from "@vercel/postgres";
import { updateReditosFutureSchedule } from "@/app/lib/server/reditosSchedule";
import {
  handleApiError,
  HttpError,
  parseJsonBody,
  parsePositiveInt,
  requireAuth,
} from "@/app/lib/server/apiUtils";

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
    const montoCapitalNum = parseFloat(String(monto_capital ?? ""));
    const montoInteresNum = parseFloat(String(monto_interes ?? ""));
    const montoTotalNum = parseFloat(String(monto_total ?? ""));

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
      const datosPrestamo = await client.sql`
        SELECT p.id_tipo_prestamo, p.saldo, tp.nombre AS tipo_prestamo_nombre
        FROM prestamo p
        LEFT JOIN tipo_prestamo tp ON p.id_tipo_prestamo = tp.id
        WHERE p.id = ${prestamoId}
        FOR UPDATE OF p;
      `;

      if (datosPrestamo.rows.length === 0) {
        throw new HttpError(404, "Préstamo no encontrado");
      }

      const { tipo_prestamo_nombre, saldo: saldoActualRaw } =
        datosPrestamo.rows[0];
      const saldoActual = parseFloat(String(saldoActualRaw ?? "0"));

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

      const effectiveCapital = Math.min(montoCapitalNum, saldoActual);

      const paymentResult = await client.sql`
        INSERT INTO pago (id_prestamo, metodo_de_pago, monto_total, fecha, monto_capital, monto_interes)
        VALUES (${prestamoId}, ${metodo}, ${montoTotalNum}, ${fechaStr}, ${effectiveCapital}, ${montoInteresNum})
        RETURNING *;
      `;

      if (effectiveCapital > 0) {
        await client.sql`
          UPDATE prestamo
          SET saldo = GREATEST(0, saldo - ${effectiveCapital}), updated_at = now()
          WHERE id = ${prestamoId};
        `;
      }

      await client.sql`
        UPDATE cronograma_pagos
        SET estado = 'pagado', id_pago = ${paymentResult.rows[0].id}
        WHERE id = ${cuotaResult.rows[0].id};
      `;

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
