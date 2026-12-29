import { NextResponse } from "next/server";
import { db, sql } from "@vercel/postgres";
import {
  Aval,
  Cliente,
  CronogramaPagos,
  Intermediario,
  Pago,
  PagoBeneficiario,
  Prestamo,
  PrestamoDetailBundle,
  PrestamoInversionista,
} from "@/app/lib/defintions";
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

    const url = new URL(request.url);
    const includeFull = url.searchParams.get("include") === "full";

    if (!includeFull) {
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
    }

    const prestamoRes = await sql<Prestamo & { tipo_prestamo_nombre: string | null }>`
      SELECT p.*, tp.nombre AS tipo_prestamo_nombre
      FROM prestamo p
      LEFT JOIN tipo_prestamo tp ON tp.id = p.id_tipo_prestamo
      WHERE p.id = ${parsedId};
    `;

    if (prestamoRes.rows.length === 0) {
      return NextResponse.json(
        { error: "Prestamo not found" },
        { status: 404 }
      );
    }

    const loan = prestamoRes.rows[0];

    const [
      clienteRes,
      avalRes,
      interRes,
      invRes,
      cronRes,
      pagosRes,
      liqRes,
    ] = await Promise.all([
      sql<Cliente>`SELECT * FROM cliente WHERE id = ${loan.id_cliente};`,
      loan.id_aval
        ? sql<Aval>`SELECT * FROM aval WHERE id = ${loan.id_aval};`
        : Promise.resolve({ rows: [] as Aval[] }),
      loan.id_intermediario
        ? sql<Intermediario>`SELECT * FROM intermediario WHERE id = ${loan.id_intermediario};`
        : Promise.resolve({ rows: [] as Intermediario[] }),
      sql<PrestamoInversionista>`
        SELECT pi.*, i.nombre_completo, i.email
        FROM prestamo_inversionista pi
        LEFT JOIN inversionista i ON pi.id_inversionista = i.id
        WHERE pi.id_prestamo = ${parsedId}
        ORDER BY pi.id_inversionista ASC;
      `,
      sql<CronogramaPagos>`
        SELECT * FROM cronograma_pagos
        WHERE id_prestamo = ${parsedId}
        ORDER BY numero_cuota ASC;
      `,
      sql<Pago>`
        SELECT * FROM pago
        WHERE id_prestamo = ${parsedId}
        ORDER BY fecha DESC, id DESC;
      `,
      sql<PagoBeneficiario>`
        SELECT
          pb.*,
          COALESCE(inv.nombre_completo, inter.nombre_completo) AS beneficiario_nombre,
          pg.fecha AS pago_fecha,
          cp.numero_cuota
        FROM pago_beneficiario pb
        LEFT JOIN inversionista inv ON inv.id = pb.id_inversionista
        LEFT JOIN intermediario inter ON inter.id = pb.id_intermediario
        LEFT JOIN pago pg ON pg.id = pb.id_pago
        LEFT JOIN cronograma_pagos cp ON cp.id_pago = pb.id_pago
        WHERE pb.id_prestamo = ${parsedId}
        ORDER BY pb.created_at DESC, pb.id DESC;
      `,
    ]);

    const bundle: PrestamoDetailBundle = {
      prestamo: loan,
      tipo_prestamo_nombre: loan.tipo_prestamo_nombre ?? "",
      cliente: clienteRes.rows[0] ?? null,
      aval: avalRes.rows[0] ?? null,
      intermediario: interRes.rows[0] ?? null,
      inversionistas: invRes.rows,
      cronograma: cronRes.rows,
      pagos: pagosRes.rows,
      liquidaciones: liqRes.rows,
    };

    return NextResponse.json(bundle);
  } catch (error) {
    return handleApiError(error, "Error fetching prestamo");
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
    const saldoNum = round2(parseFloat(String(saldo ?? "")));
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

    await client.sql`BEGIN`;

    try {
      const prevLoanRes = await client.sql<Prestamo>`
        SELECT * FROM prestamo WHERE id = ${parsedId} FOR UPDATE;
      `;

      if (prevLoanRes.rows.length === 0) {
        throw new HttpError(404, "Prestamo not found");
      }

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
            dias_pago = ${diasPagoNormalized},
            tipo_comision_intermediario = ${commission.tipo},
            valor_comision_intermediario = ${commission.valor},
            updated_at = now()
        WHERE id = ${parsedId}
        RETURNING *;
      `;

      if (Array.isArray(inversionistas)) {
        const pagosCountRes = await client.sql<{ count: number }>`
          SELECT COUNT(*)::int AS count FROM pago WHERE id_prestamo = ${parsedId};
        `;
        if (Number(pagosCountRes.rows[0]?.count ?? 0) > 0) {
          throw new HttpError(
            409,
            "No se pueden modificar los inversionistas de un préstamo que ya tiene pagos registrados."
          );
        }

        const normalizedInvestors: {
          invId: number;
          montoInv: number;
          ganInv: number;
          ganAdm: number;
        }[] = [];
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
            throw new HttpError(400, "Datos de inversionista inválidos");
          }
          if (seen.has(invId)) {
            throw new HttpError(
              400,
              "No se puede repetir el mismo inversionista en un préstamo"
            );
          }
          seen.add(invId);
          normalizedInvestors.push({ invId, montoInv, ganInv, ganAdm });
        }

        // Refund previous investors' capital before re-allocating
        const prevInvs = await client.sql<{
          id_inversionista: number;
          saldo_invertido: string;
        }>`
          SELECT id_inversionista, saldo_invertido
          FROM prestamo_inversionista
          WHERE id_prestamo = ${parsedId}
          ORDER BY id_inversionista ASC;
        `;

        for (const prev of prevInvs.rows) {
          const refundAmt = round2(
            parseFloat(String(prev.saldo_invertido ?? "0")) || 0
          );
          if (refundAmt > 0) {
            await client.sql`
              UPDATE inversionista
              SET saldo = saldo + ${refundAmt}, updated_at = now()
              WHERE id = ${prev.id_inversionista};
            `;
          }
        }

        await client.sql`
          DELETE FROM movimiento_inversionista
          WHERE id_prestamo = ${parsedId} AND tipo = 'inversion_prestamo';
        `;
        await client.sql`
          DELETE FROM prestamo_inversionista WHERE id_prestamo = ${parsedId};
        `;

        normalizedInvestors.sort((a, b) => a.invId - b.invId);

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
            throw new HttpError(
              404,
              `Inversionista #${inv.invId} no encontrado`
            );
          }

          const saldoDisp =
            parseFloat(String(invRes.rows[0].saldo ?? "0")) || 0;
          if (saldoDisp + 0.001 < inv.montoInv) {
            throw new HttpError(
              400,
              `Saldo insuficiente para ${invRes.rows[0].nombre_completo}: disponible $${saldoDisp.toFixed(2)}, requerido $${inv.montoInv.toFixed(2)}.`
            );
          }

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
              ${parsedId}, ${inv.invId}, ${inv.montoInv}, ${inv.montoInv},
              ${inv.ganInv}, ${inv.ganAdm}
            );
          `;

          await client.sql`
            INSERT INTO movimiento_inversionista (
              id_inversionista, id_prestamo, tipo, monto, fecha, notas
            )
            VALUES (
              ${inv.invId}, ${parsedId}, 'inversion_prestamo', ${inv.montoInv},
              ${fechaInicio}, ${`Inversión en préstamo #${parsedId}`}
            );
          `;
        }
      }

      // Sync pending origination-only intermediary payout if commission config changed
      const settledOrigRes = await client.sql<{ count: number }>`
        SELECT COUNT(*)::int AS count
        FROM pago_beneficiario
        WHERE id_prestamo = ${parsedId}
          AND id_pago IS NULL
          AND tipo_beneficiario = 'intermediario'
          AND estado IN ('pagado', 'reinvirtio', 'mixto');
      `;
      if (Number(settledOrigRes.rows[0]?.count ?? 0) === 0) {
        await client.sql`
          DELETE FROM pago_beneficiario
          WHERE id_prestamo = ${parsedId}
            AND id_pago IS NULL
            AND tipo_beneficiario = 'intermediario'
            AND estado = 'pendiente';
        `;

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
                ? `Comisión fija por originación de préstamo #${parsedId}`
                : `Comisión ${(commission.valor * 100).toFixed(2)}% del monto de préstamo #${parsedId}`;

            await client.sql`
              INSERT INTO pago_beneficiario (
                id_prestamo, id_pago, tipo_beneficiario,
                id_inversionista, id_intermediario,
                monto_capital, monto_ganancia, monto_total,
                estado, destino_capital, destino_ganancia, notas
              )
              VALUES (
                ${parsedId}, NULL, 'intermediario',
                NULL, ${intermediarioRes.value},
                0.00, ${comisionMonto}, ${comisionMonto},
                'pendiente', 'no_aplica', NULL, ${notas}
              );
            `;
          }
        }
      }

      // Regenerate payment schedule on edit when requested & loan has 0 recorded payments
      if (Array.isArray(cronogramaPagos) && cronogramaPagos.length > 0) {
        const pagosCountRes = await client.sql<{ count: number }>`
          SELECT COUNT(*)::int AS count FROM pago WHERE id_prestamo = ${parsedId};
        `;
        if (Number(pagosCountRes.rows[0]?.count ?? 0) > 0) {
          throw new HttpError(
            409,
            "No se puede regenerar el cronograma de un préstamo que ya tiene pagos registrados."
          );
        }

        await client.sql`
          DELETE FROM cronograma_pagos WHERE id_prestamo = ${parsedId};
        `;

        for (const cuota of cronogramaPagos) {
          const cuotaNum = parsePositiveInt(cuota.numero_cuota);
          if (
            !cuotaNum ||
            !cuota.fecha_limite ||
            cuota.saldo_capital_inicial === undefined ||
            cuota.pago_capital === undefined ||
            cuota.pago_interes === undefined ||
            cuota.monto_cuota === undefined ||
            cuota.saldo_capital_final === undefined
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
              ${parsedId}, ${cuotaNum}, ${cuota.fecha_limite},
              ${cuota.saldo_capital_inicial}, ${cuota.pago_capital}, ${cuota.pago_interes},
              ${cuota.monto_cuota}, ${cuota.saldo_capital_final}, ${cuota.estado ?? "pendiente"}
            );
          `;
        }
      }

      await logAudit(client, auth.user, {
        accion: "editar",
        entidad: "prestamo",
        entidad_id: parsedId,
        descripcion: `Editó préstamo #${parsedId} (Monto: $${montoNum.toFixed(2)}, Saldo: $${saldoNum.toFixed(2)})`,
        detalles: {
          id_cliente: clienteId,
          monto: montoNum,
          saldo: saldoNum,
          tasa_interes: tasaPercent,
          periodicidad: periodicidadTitleCase,
          dias_pago: diasPagoNormalized,
        },
      });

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
  const auth = await requireAuthUser();
  if (!auth.ok) return auth.response;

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

      const settledPayouts = await client.sql<{ count: number }>`
        SELECT COUNT(*)::int AS count
        FROM pago_beneficiario
        WHERE id_prestamo = ${parsedId}
          AND estado IN ('pagado', 'reinvirtio', 'mixto');
      `;
      if (Number(settledPayouts.rows[0]?.count ?? 0) > 0) {
        throw new HttpError(
          409,
          "No se puede eliminar este préstamo porque tiene liquidaciones ya pagadas o reinvertidas. Revierte las liquidaciones primero."
        );
      }

      const activeInvs = await client.sql<{
        id_inversionista: number;
        saldo_invertido: string;
      }>`
        SELECT id_inversionista, saldo_invertido
        FROM prestamo_inversionista
        WHERE id_prestamo = ${parsedId}
        ORDER BY id_inversionista ASC;
      `;

      const today = new Date().toISOString().split("T")[0];
      for (const inv of activeInvs.rows) {
        const refundAmt = round2(
          parseFloat(String(inv.saldo_invertido ?? "0")) || 0
        );
        if (refundAmt > 0) {
          await client.sql`
            UPDATE inversionista
            SET saldo = saldo + ${refundAmt}, updated_at = now()
            WHERE id = ${inv.id_inversionista};
          `;
          await client.sql`
            INSERT INTO movimiento_inversionista (
              id_inversionista, tipo, monto, fecha, notas
            )
            VALUES (
              ${inv.id_inversionista}, 'retorno_capital', ${refundAmt}, ${today},
              ${`Devolución de capital por eliminación de préstamo #${parsedId}`}
            );
          `;
        }
      }

      await client.sql`DELETE FROM pago_beneficiario WHERE id_prestamo = ${parsedId};`;
      await client.sql`DELETE FROM cronograma_pagos WHERE id_prestamo = ${parsedId};`;
      await client.sql`DELETE FROM pago WHERE id_prestamo = ${parsedId};`;
      await client.sql`DELETE FROM prestamo_inversionista WHERE id_prestamo = ${parsedId};`;
      await client.sql`DELETE FROM prestamo WHERE id = ${parsedId};`;

      await logAudit(client, auth.user, {
        accion: "eliminar",
        entidad: "prestamo",
        entidad_id: parsedId,
        descripcion: `Eliminó préstamo #${parsedId}`,
      });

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
