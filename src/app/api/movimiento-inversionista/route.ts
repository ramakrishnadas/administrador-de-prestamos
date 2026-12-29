import { NextResponse } from "next/server";
import { db, sql } from "@vercel/postgres";
import { MovimientoInversionista } from "@/app/lib/defintions";
import {
  handleApiError,
  HttpError,
  parseJsonBody,
  parsePositiveInt,
  requireAuth,
  requireAuthUser,
} from "@/app/lib/server/apiUtils";
import { logAudit } from "@/app/lib/server/auditLog";

const MANUAL_MOVEMENT_TYPES = new Set(["deposito", "retiro", "ajuste"]);

export async function GET(request: Request) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const url = new URL(request.url);
    const idInvParam = url.searchParams.get("id_inversionista");
    const limitParam = url.searchParams.get("limit");
    const idInv = idInvParam ? parsePositiveInt(idInvParam) : null;
    const parsedLimit = limitParam ? parsePositiveInt(limitParam) : null;

    if ((idInvParam && !idInv) || (limitParam && !parsedLimit)) {
      return NextResponse.json(
        { error: "Parámetro de consulta inválido" },
        { status: 400 }
      );
    }

    const safeLimit = parsedLimit ? Math.min(parsedLimit, 5000) : 2000;

    const data = await sql<MovimientoInversionista>`
      SELECT
        m.*,
        i.nombre_completo AS inversionista_nombre,
        c.nombre_completo AS cliente_nombre
      FROM movimiento_inversionista m
      INNER JOIN inversionista i ON i.id = m.id_inversionista
      LEFT JOIN prestamo p ON p.id = m.id_prestamo
      LEFT JOIN cliente c ON c.id = p.id_cliente
      WHERE (${idInv}::int IS NULL OR m.id_inversionista = ${idInv})
      ORDER BY m.fecha DESC, m.id DESC
      LIMIT ${safeLimit};
    `;

    return NextResponse.json(data.rows);
  } catch (error) {
    return handleApiError(error, "Error al obtener movimientos de capital");
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthUser();
  if (!auth.ok) return auth.response;

  const client = await db.connect();

  try {
    const parsedBody = await parseJsonBody<{
      id_inversionista?: unknown;
      tipo?: unknown;
      monto?: unknown;
      metodo_de_pago?: unknown;
      referencia?: unknown;
      fecha?: unknown;
      notas?: unknown;
    }>(request);
    if (!parsedBody.ok) return parsedBody.response;

    const {
      id_inversionista,
      tipo,
      monto,
      metodo_de_pago,
      referencia,
      fecha,
      notas,
    } = parsedBody.data;

    const inversionistaId = parsePositiveInt(id_inversionista);
    if (!inversionistaId) {
      return NextResponse.json(
        { error: "Inversionista inválido" },
        { status: 400 }
      );
    }

    const tipoStr = String(tipo ?? "").trim();
    if (!MANUAL_MOVEMENT_TYPES.has(tipoStr)) {
      return NextResponse.json(
        {
          error:
            "Tipo de movimiento inválido (permitidos: deposito, retiro, ajuste)",
        },
        { status: 400 }
      );
    }

    const montoNum = Math.round(parseFloat(String(monto ?? "")) * 100) / 100;
    if (isNaN(montoNum)) {
      return NextResponse.json({ error: "Monto inválido" }, { status: 400 });
    }
    if (tipoStr === "ajuste") {
      if (montoNum === 0) {
        return NextResponse.json(
          { error: "El monto del ajuste no puede ser 0" },
          { status: 400 }
        );
      }
    } else if (montoNum <= 0) {
      return NextResponse.json(
        { error: "El monto debe ser mayor a 0" },
        { status: 400 }
      );
    }

    const metodoStr = String(metodo_de_pago ?? "").trim();
    const referenciaStr = String(referencia ?? "").trim();
    const notasStr = String(notas ?? "").trim();
    const fechaStr =
      typeof fecha === "string" && fecha.trim() !== ""
        ? fecha.trim()
        : new Date().toISOString().split("T")[0];

    await client.sql`BEGIN`;
    try {
      const invRes = await client.sql<{
        id: number;
        nombre_completo: string;
        saldo: string;
      }>`
        SELECT id, nombre_completo, saldo
        FROM inversionista
        WHERE id = ${inversionistaId}
        FOR UPDATE;
      `;

      if (invRes.rows.length === 0) {
        throw new HttpError(404, "Inversionista no encontrado");
      }

      const saldoActual = parseFloat(String(invRes.rows[0].saldo ?? "0")) || 0;
      let delta = 0;

      if (tipoStr === "deposito") {
        delta = montoNum;
      } else if (tipoStr === "retiro") {
        delta = -montoNum;
      } else {
        delta = montoNum;
      }

      const nuevoSaldo = Math.round((saldoActual + delta) * 100) / 100;
      if (nuevoSaldo < 0) {
        throw new HttpError(
          400,
          `Saldo disponible insuficiente ($${saldoActual.toFixed(2)}) para realizar esta operación.`
        );
      }

      await client.sql`
        UPDATE inversionista
        SET saldo = ${nuevoSaldo}, updated_at = now()
        WHERE id = ${inversionistaId};
      `;

      const movRes = await client.sql<MovimientoInversionista>`
        INSERT INTO movimiento_inversionista (
          id_inversionista, tipo, monto, metodo_de_pago, referencia, fecha, notas
        )
        VALUES (
          ${inversionistaId}, ${tipoStr}, ${montoNum}, ${metodoStr},
          ${referenciaStr}, ${fechaStr}, ${notasStr}
        )
        RETURNING *;
      `;

      await logAudit(client, auth.user, {
        accion: tipoStr as "deposito" | "retiro" | "ajuste",
        entidad: "movimiento_inversionista",
        entidad_id: inversionistaId,
        descripcion: `Registró ${tipoStr} de $${Math.abs(montoNum).toFixed(2)} para ${invRes.rows[0].nombre_completo} (Nuevo saldo: $${nuevoSaldo.toFixed(2)})`,
        detalles: {
          id_inversionista: inversionistaId,
          monto: montoNum,
          saldo_anterior: saldoActual,
          saldo_nuevo: nuevoSaldo,
          metodo_de_pago: metodoStr,
          referencia: referenciaStr,
          notas: notasStr,
        },
      });

      await client.sql`COMMIT`;

      return NextResponse.json(
        {
          movimiento: movRes.rows[0],
          saldo_disponible: nuevoSaldo.toFixed(2),
        },
        { status: 201 }
      );
    } catch (err) {
      try {
        await client.sql`ROLLBACK`;
      } catch {
        // ignore rollback error
      }
      throw err;
    }
  } catch (error) {
    return handleApiError(error, "Error al registrar movimiento de capital");
  } finally {
    client.release();
  }
}
