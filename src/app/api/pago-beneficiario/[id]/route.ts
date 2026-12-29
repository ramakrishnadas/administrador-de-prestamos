import { NextResponse } from "next/server";
import { db, sql } from "@vercel/postgres";
import { PagoBeneficiario } from "@/app/lib/defintions";
import {
  handleApiError,
  HttpError,
  parseJsonBody,
  parsePositiveInt,
  requireAuth,
  requireAuthUser,
} from "@/app/lib/server/apiUtils";
import { logAudit } from "@/app/lib/server/auditLog";

const round2 = (n: number) => Math.round(n * 100) / 100;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const { id } = await params;
    const payoutId = parsePositiveInt(id);
    if (!payoutId) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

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
      WHERE pb.id = ${payoutId};
    `;

    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Liquidación no encontrada" },
        { status: 404 }
      );
    }

    return NextResponse.json(data.rows[0]);
  } catch (error) {
    return handleApiError(error, "Error al obtener liquidación");
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthUser();
  if (!auth.ok) return auth.response;

  const client = await db.connect();

  try {
    const { id } = await params;
    const payoutId = parsePositiveInt(id);
    if (!payoutId) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    const parsedBody = await parseJsonBody<{
      action?: unknown;
      modo?: unknown;
      destino_capital?: unknown;
      destino_ganancia?: unknown;
      metodo_de_pago?: unknown;
      fecha_pago?: unknown;
      referencia?: unknown;
      notas?: unknown;
    }>(request);
    if (!parsedBody.ok) return parsedBody.response;

    const action = String(parsedBody.data.action ?? "liquidar").trim();

    await client.sql`BEGIN`;
    try {
      const existingRes = await client.sql<PagoBeneficiario>`
        SELECT * FROM pago_beneficiario WHERE id = ${payoutId} FOR UPDATE;
      `;

      if (existingRes.rows.length === 0) {
        throw new HttpError(404, "Liquidación no encontrada");
      }

      const pb = existingRes.rows[0];
      const montoCapital = round2(parseFloat(String(pb.monto_capital ?? "0")) || 0);
      const montoGanancia = round2(parseFloat(String(pb.monto_ganancia ?? "0")) || 0);

      if (action === "liquidar") {
        if (pb.estado !== "pendiente") {
          throw new HttpError(
            409,
            "Solo se pueden liquidar registros en estado pendiente."
          );
        }

        const modo = String(parsedBody.data.modo ?? "pagado").trim();
        if (!["pagado", "reinvirtio", "mixto"].includes(modo)) {
          throw new HttpError(400, "Modo de liquidación inválido.");
        }

        if (pb.tipo_beneficiario === "intermediario" && modo !== "pagado") {
          throw new HttpError(
            400,
            "Las comisiones de intermediarios solo pueden liquidarse como pago."
          );
        }

        let destinoCapital: "pagado" | "saldo" | "no_aplica" =
          montoCapital > 0 ? "pagado" : "no_aplica";
        let destinoGanancia: "pagado" | "saldo" | "no_aplica" =
          montoGanancia > 0 ? "pagado" : "no_aplica";
        let finalEstado: "pagado" | "reinvirtio" | "mixto" = "pagado";

        if (modo === "pagado") {
          destinoCapital = montoCapital > 0 ? "pagado" : "no_aplica";
          destinoGanancia = montoGanancia > 0 ? "pagado" : "no_aplica";
          finalEstado = "pagado";
        } else if (modo === "reinvirtio") {
          destinoCapital = montoCapital > 0 ? "saldo" : "no_aplica";
          destinoGanancia = montoGanancia > 0 ? "saldo" : "no_aplica";
          finalEstado = "reinvirtio";
        } else {
          // mixto
          const reqCap = String(parsedBody.data.destino_capital ?? "saldo").trim();
          const reqGan = String(parsedBody.data.destino_ganancia ?? "pagado").trim();

          destinoCapital =
            montoCapital > 0
              ? reqCap === "saldo"
                ? "saldo"
                : "pagado"
              : "no_aplica";
          destinoGanancia =
            montoGanancia > 0
              ? reqGan === "saldo"
                ? "saldo"
                : "pagado"
              : "no_aplica";

          const hasPagado =
            destinoCapital === "pagado" || destinoGanancia === "pagado";
          const hasSaldo =
            destinoCapital === "saldo" || destinoGanancia === "saldo";

          if (hasPagado && hasSaldo) {
            finalEstado = "mixto";
          } else if (hasSaldo) {
            finalEstado = "reinvirtio";
          } else {
            finalEstado = "pagado";
          }
        }

        const anyCashPaid =
          destinoCapital === "pagado" || destinoGanancia === "pagado";
        const metodo = String(parsedBody.data.metodo_de_pago ?? "").trim();
        if (anyCashPaid && !metodo) {
          throw new HttpError(
            400,
            "Selecciona un método de pago para el monto pagado."
          );
        }

        const fechaPago =
          typeof parsedBody.data.fecha_pago === "string" &&
          parsedBody.data.fecha_pago.trim() !== ""
            ? parsedBody.data.fecha_pago.trim()
            : new Date().toISOString().split("T")[0];
        const referencia = String(parsedBody.data.referencia ?? "").trim();
        const notas =
          parsedBody.data.notas !== undefined
            ? String(parsedBody.data.notas ?? "").trim()
            : pb.notas ?? "";

        const capitalToSaldo = destinoCapital === "saldo" ? montoCapital : 0;
        const gananciaToSaldo = destinoGanancia === "saldo" ? montoGanancia : 0;
        const totalToSaldo = round2(capitalToSaldo + gananciaToSaldo);

        if (totalToSaldo > 0) {
          if (!pb.id_inversionista) {
            throw new HttpError(
              400,
              "No se puede abonar al saldo sin un inversionista asociado."
            );
          }

          await client.sql`
            SELECT id FROM inversionista
            WHERE id = ${pb.id_inversionista}
            FOR UPDATE;
          `;

          await client.sql`
            UPDATE inversionista
            SET saldo = saldo + ${totalToSaldo}, updated_at = now()
            WHERE id = ${pb.id_inversionista};
          `;

          if (capitalToSaldo > 0) {
            await client.sql`
              INSERT INTO movimiento_inversionista (
                id_inversionista, id_prestamo, id_pago, id_pago_beneficiario,
                tipo, monto, referencia, fecha, notas
              )
              VALUES (
                ${pb.id_inversionista}, ${pb.id_prestamo}, ${pb.id_pago}, ${pb.id},
                'retorno_capital', ${capitalToSaldo}, ${referencia}, ${fechaPago},
                ${notas || `Retorno de capital de préstamo #${pb.id_prestamo}`}
              );
            `;
          }

          if (gananciaToSaldo > 0) {
            await client.sql`
              INSERT INTO movimiento_inversionista (
                id_inversionista, id_prestamo, id_pago, id_pago_beneficiario,
                tipo, monto, referencia, fecha, notas
              )
              VALUES (
                ${pb.id_inversionista}, ${pb.id_prestamo}, ${pb.id_pago}, ${pb.id},
                'reinversion_ganancia', ${gananciaToSaldo}, ${referencia}, ${fechaPago},
                ${notas || `Reinversión de ganancia de préstamo #${pb.id_prestamo}`}
              );
            `;
          }
        }

        const updatedRes = await client.sql<PagoBeneficiario>`
          UPDATE pago_beneficiario
          SET estado = ${finalEstado},
              destino_capital = ${destinoCapital},
              destino_ganancia = ${destinoGanancia},
              metodo_de_pago = ${anyCashPaid ? metodo : ""},
              fecha_pago = ${fechaPago},
              referencia = ${referencia},
              notas = ${notas},
              updated_at = now()
          WHERE id = ${payoutId}
          RETURNING *;
        `;

        await logAudit(client, auth.user, {
          accion: "liquidar",
          entidad: "pago_beneficiario",
          entidad_id: payoutId,
          descripcion: `Liquidó $${Number(pb.monto_total).toFixed(2)} (${finalEstado}) para ${pb.tipo_beneficiario} en préstamo #${pb.id_prestamo}`,
          detalles: {
            id_prestamo: pb.id_prestamo,
            tipo_beneficiario: pb.tipo_beneficiario,
            monto_capital: montoCapital,
            monto_ganancia: montoGanancia,
            estado: finalEstado,
            destino_capital: destinoCapital,
            destino_ganancia: destinoGanancia,
            metodo_de_pago: anyCashPaid ? metodo : "",
            referencia,
          },
        });

        await client.sql`COMMIT`;
        return NextResponse.json(updatedRes.rows[0]);
      }

      if (action === "revertir") {
        if (!["pagado", "reinvirtio", "mixto", "cancelado"].includes(pb.estado)) {
          throw new HttpError(
            409,
            "Esta liquidación ya se encuentra en estado pendiente."
          );
        }

        if (pb.tipo_beneficiario === "inversionista" && pb.id_inversionista) {
          const movsRes = await client.sql<{ total: string }>`
            SELECT COALESCE(SUM(monto), 0)::text AS total
            FROM movimiento_inversionista
            WHERE id_pago_beneficiario = ${payoutId}
              AND tipo IN ('retorno_capital', 'reinversion_ganancia');
          `;
          const totalToReverse = round2(
            parseFloat(String(movsRes.rows[0]?.total ?? "0")) || 0
          );

          if (totalToReverse > 0) {
            const invRes = await client.sql<{ saldo: string }>`
              SELECT saldo FROM inversionista
              WHERE id = ${pb.id_inversionista}
              FOR UPDATE;
            `;
            const currentSaldo =
              parseFloat(String(invRes.rows[0]?.saldo ?? "0")) || 0;

            if (currentSaldo + 0.001 < totalToReverse) {
              throw new HttpError(
                409,
                `No se puede revertir: el inversionista solo tiene $${currentSaldo.toFixed(2)} disponibles y se requieren $${totalToReverse.toFixed(2)} (los fondos ya fueron invertidos o retirados).`
              );
            }

            await client.sql`
              UPDATE inversionista
              SET saldo = GREATEST(0, saldo - ${totalToReverse}), updated_at = now()
              WHERE id = ${pb.id_inversionista};
            `;

            await client.sql`
              DELETE FROM movimiento_inversionista
              WHERE id_pago_beneficiario = ${payoutId}
                AND tipo IN ('retorno_capital', 'reinversion_ganancia');
            `;
          }
        }

        const resetDestCap = montoCapital > 0 ? null : "no_aplica";
        const resetDestGan = montoGanancia > 0 ? null : "no_aplica";

        const updatedRes = await client.sql<PagoBeneficiario>`
          UPDATE pago_beneficiario
          SET estado = 'pendiente',
              destino_capital = ${resetDestCap},
              destino_ganancia = ${resetDestGan},
              metodo_de_pago = '',
              fecha_pago = NULL,
              referencia = '',
              updated_at = now()
          WHERE id = ${payoutId}
          RETURNING *;
        `;

        await logAudit(client, auth.user, {
          accion: "revertir",
          entidad: "pago_beneficiario",
          entidad_id: payoutId,
          descripcion: `Revirtió liquidación #${payoutId} ($${Number(pb.monto_total).toFixed(2)}) a pendiente en préstamo #${pb.id_prestamo}`,
          detalles: {
            id_prestamo: pb.id_prestamo,
            estado_anterior: pb.estado,
            monto_total: pb.monto_total,
          },
        });

        await client.sql`COMMIT`;
        return NextResponse.json(updatedRes.rows[0]);
      }

      if (action === "cancelar") {
        if (pb.estado !== "pendiente") {
          throw new HttpError(
            409,
            "Solo se pueden cancelar liquidaciones pendientes."
          );
        }

        const notas =
          parsedBody.data.notas !== undefined
            ? String(parsedBody.data.notas ?? "").trim()
            : pb.notas ?? "";

        const updatedRes = await client.sql<PagoBeneficiario>`
          UPDATE pago_beneficiario
          SET estado = 'cancelado',
              notas = ${notas},
              updated_at = now()
          WHERE id = ${payoutId}
          RETURNING *;
        `;

        await logAudit(client, auth.user, {
          accion: "cancelar",
          entidad: "pago_beneficiario",
          entidad_id: payoutId,
          descripcion: `Canceló liquidación #${payoutId} ($${Number(pb.monto_total).toFixed(2)}) en préstamo #${pb.id_prestamo}`,
          detalles: { id_prestamo: pb.id_prestamo, notas },
        });

        await client.sql`COMMIT`;
        return NextResponse.json(updatedRes.rows[0]);
      }

      throw new HttpError(400, "Acción inválida");
    } catch (err) {
      try {
        await client.sql`ROLLBACK`;
      } catch {
        // ignore rollback error
      }
      throw err;
    }
  } catch (error) {
    return handleApiError(error, "Error al actualizar liquidación");
  } finally {
    client.release();
  }
}
