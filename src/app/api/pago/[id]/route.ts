import { NextResponse } from "next/server";
import { db, sql } from "@vercel/postgres";
import { Pago } from "@/app/lib/defintions";
import { updateReditosFutureSchedule } from "@/app/lib/server/reditosSchedule";
import {
  handleApiError,
  HttpError,
  parseJsonBody,
  parsePositiveInt,
  requireAuth,
  requireAuthUser,
} from "@/app/lib/server/apiUtils";
import { logAudit } from "@/app/lib/server/auditLog";
import { round2 } from "@/app/lib/server/commissionUtils";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const { id } = await params;
    const prestamoId = parsePositiveInt(id);
    if (!prestamoId) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    const data = await sql<Pago>`
      SELECT * FROM pago WHERE id_prestamo = ${prestamoId} ORDER BY fecha DESC, id DESC;
    `;

    if (data.rows.length === 0) {
      return NextResponse.json({ error: "Pagos not found" }, { status: 404 });
    }

    return NextResponse.json(data.rows);
  } catch (error) {
    return handleApiError(error, "Error fetching pagos");
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthUser();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const pagoId = parsePositiveInt(id);
    if (!pagoId) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    const parsedBody = await parseJsonBody<{
      id_prestamo?: unknown;
      metodo_de_pago?: unknown;
      monto_total?: unknown;
      monto_capital?: unknown;
      monto_interes?: unknown;
      fecha?: unknown;
    }>(request);
    if (!parsedBody.ok) return parsedBody.response;

    const {
      id_prestamo,
      metodo_de_pago,
      monto_total,
      monto_capital,
      monto_interes,
      fecha,
    } = parsedBody.data;

    const prestamoId = parsePositiveInt(id_prestamo);
    if (!prestamoId) {
      return NextResponse.json(
        { error: "Invalid id_prestamo" },
        { status: 400 }
      );
    }

    const metodo = String(metodo_de_pago ?? "").trim();
    const totalNum = parseFloat(String(monto_total ?? ""));
    const capitalNum = parseFloat(String(monto_capital ?? "0"));
    const interesNum = parseFloat(String(monto_interes ?? "0"));

    if (
      !metodo ||
      isNaN(totalNum) ||
      totalNum <= 0 ||
      isNaN(capitalNum) ||
      capitalNum < 0 ||
      isNaN(interesNum) ||
      interesNum < 0 ||
      typeof fecha !== "string" ||
      fecha.trim() === ""
    ) {
      return NextResponse.json(
        { error: "Datos de pago inválidos" },
        { status: 400 }
      );
    }

    const data = await sql<Pago>`
      UPDATE pago
      SET id_prestamo = ${prestamoId},
          metodo_de_pago = ${metodo},
          monto_total = ${totalNum},
          monto_capital = ${capitalNum},
          monto_interes = ${interesNum},
          fecha = ${fecha},
          updated_at = now()
      WHERE id = ${pagoId}
      RETURNING id, id_prestamo, metodo_de_pago, monto_total, monto_capital, monto_interes, fecha;
    `;

    if (data.rows.length === 0) {
      return NextResponse.json({ error: "Pago not found" }, { status: 404 });
    }

    await logAudit(null, auth.user, {
      accion: "editar",
      entidad: "pago",
      entidad_id: pagoId,
      descripcion: `Editó pago #${pagoId} del préstamo #${prestamoId} ($${totalNum.toFixed(2)})`,
      detalles: {
        id_prestamo: prestamoId,
        monto_total: totalNum,
        monto_capital: capitalNum,
        monto_interes: interesNum,
        metodo_de_pago: metodo,
        fecha,
      },
    });

    return NextResponse.json(data.rows[0]);
  } catch (error) {
    return handleApiError(error, "Error updating pago");
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthUser();
  if (!auth.ok) return auth.response;

  const client = await db.connect();

  try {
    const { id } = await params;
    const pagoId = parsePositiveInt(id);
    if (!pagoId) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    await client.sql`BEGIN`;

    try {
      const paymentResult = await client.sql`
        SELECT id_prestamo, monto_capital, monto_total
        FROM pago
        WHERE id = ${pagoId}
        FOR UPDATE;
      `;

      if (paymentResult.rows.length === 0) {
        throw new HttpError(404, "Pago no encontrado");
      }

      const { id_prestamo, monto_capital } = paymentResult.rows[0];
      const prestamoId = Number(id_prestamo);

      // Guard: block deleting client payment if any generated payout is already settled
      const linkedPayoutsRes = await client.sql<{
        id: number;
        tipo_beneficiario: string;
        id_inversionista: number | null;
        monto_capital: string;
        estado: string;
      }>`
        SELECT id, tipo_beneficiario, id_inversionista, monto_capital, estado
        FROM pago_beneficiario
        WHERE id_pago = ${pagoId}
        FOR UPDATE;
      `;

      const hasSettled = linkedPayoutsRes.rows.some((pb) =>
        ["pagado", "reinvirtio", "mixto"].includes(pb.estado)
      );
      if (hasSettled) {
        throw new HttpError(
          409,
          "No se puede eliminar este pago porque tiene liquidaciones ya pagadas o reinvertidas. Revierte primero esas liquidaciones en la sección Liquidaciones."
        );
      }

      const datosPrestamo = await client.sql`
        SELECT p.id, p.saldo, tp.nombre AS tipo_prestamo_nombre
        FROM prestamo p
        LEFT JOIN tipo_prestamo tp ON p.id_tipo_prestamo = tp.id
        WHERE p.id = ${prestamoId}
        FOR UPDATE OF p;
      `;

      if (datosPrestamo.rows.length === 0) {
        throw new HttpError(404, "Préstamo no encontrado");
      }

      const { tipo_prestamo_nombre, saldo: saldoAnteriorRaw } =
        datosPrestamo.rows[0];
      const saldoAnterior = parseFloat(String(saldoAnteriorRaw ?? "0"));
      const montoCapitalNum = round2(parseFloat(String(monto_capital ?? "0")));

      // Restore investor saldo_invertido using the exact capital share recorded on pago_beneficiario
      for (const pb of linkedPayoutsRes.rows) {
        if (pb.tipo_beneficiario === "inversionista" && pb.id_inversionista) {
          const capRestore = round2(
            parseFloat(String(pb.monto_capital ?? "0")) || 0
          );
          if (capRestore > 0) {
            await client.sql`
              UPDATE prestamo_inversionista
              SET saldo_invertido = LEAST(monto_invertido, saldo_invertido + ${capRestore})
              WHERE id_prestamo = ${prestamoId}
                AND id_inversionista = ${pb.id_inversionista};
            `;
          }
        }
      }

      if (montoCapitalNum > 0) {
        await client.sql`
          UPDATE prestamo
          SET saldo = saldo + ${montoCapitalNum}, updated_at = now()
          WHERE id = ${prestamoId};
        `;
      }

      await client.sql`
        UPDATE cronograma_pagos
        SET estado = 'pendiente', id_pago = NULL
        WHERE id_pago = ${pagoId};
      `;

      if (tipo_prestamo_nombre === "Reditos") {
        if (montoCapitalNum > 0) {
          await client.sql`
            UPDATE prestamo
            SET monto = monto + ${montoCapitalNum}, updated_at = now()
            WHERE id = ${prestamoId};
          `;
        }

        const nuevoSaldo = saldoAnterior + montoCapitalNum;
        if (saldoAnterior <= 0 && nuevoSaldo > 0) {
          await client.sql`
            UPDATE cronograma_pagos
            SET estado = 'pendiente'
            WHERE id_prestamo = ${prestamoId} AND estado = 'cancelado';
          `;
        }

        if (nuevoSaldo > 0) {
          await updateReditosFutureSchedule(client, prestamoId);
        }
      }

      const deleteResult = await client.sql`
        DELETE FROM pago WHERE id = ${pagoId} RETURNING id;
      `;

      if (deleteResult.rows.length === 0) {
        throw new HttpError(500, "Error al eliminar el registro de pago");
      }

      await logAudit(client, auth.user, {
        accion: "eliminar",
        entidad: "pago",
        entidad_id: pagoId,
        descripcion: `Eliminó pago #${pagoId} ($${Number(paymentResult.rows[0].monto_total ?? 0).toFixed(2)}) del préstamo #${prestamoId}`,
        detalles: {
          id_prestamo: prestamoId,
          monto_total: paymentResult.rows[0].monto_total,
          monto_capital: montoCapitalNum,
        },
      });

      await client.sql`COMMIT`;
      return NextResponse.json({ message: "Pago eliminado exitosamente" });
    } catch (err) {
      try {
        await client.sql`ROLLBACK`;
      } catch {
        // Ignore rollback errors
      }
      throw err;
    }
  } catch (error) {
    return handleApiError(error, "Error al eliminar pago");
  } finally {
    client.release();
  }
}
