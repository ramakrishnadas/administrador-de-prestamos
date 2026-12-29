import { NextResponse } from "next/server";
import { db } from "@vercel/postgres";
import {
  handleApiError,
  HttpError,
  parsePositiveInt,
  requireAuthUser,
} from "@/app/lib/server/apiUtils";
import { logAudit } from "@/app/lib/server/auditLog";
import { round2 } from "@/app/lib/server/commissionUtils";

export async function DELETE(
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

    await client.sql`BEGIN`;

    try {
      const prestamoExists = await client.sql`
        SELECT id FROM prestamo WHERE id = ${prestamoId} FOR UPDATE;
      `;

      if (prestamoExists.rows.length === 0) {
        throw new HttpError(404, "Préstamo no encontrado");
      }

      const settledPayouts = await client.sql<{ count: number }>`
        SELECT COUNT(*)::int AS count
        FROM pago_beneficiario
        WHERE id_prestamo = ${prestamoId}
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
        WHERE id_prestamo = ${prestamoId}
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
              ${`Devolución de capital por eliminación de préstamo #${prestamoId}`}
            );
          `;
        }
      }

      // Delete in dependency order: pago_beneficiario & cronograma_pagos reference pago(id)
      await client.sql`
        DELETE FROM pago_beneficiario WHERE id_prestamo = ${prestamoId};
      `;

      await client.sql`
        DELETE FROM cronograma_pagos WHERE id_prestamo = ${prestamoId};
      `;

      await client.sql`
        DELETE FROM pago WHERE id_prestamo = ${prestamoId};
      `;

      await client.sql`
        DELETE FROM prestamo_inversionista WHERE id_prestamo = ${prestamoId};
      `;

      const deletedPrestamo = await client.sql`
        DELETE FROM prestamo WHERE id = ${prestamoId} RETURNING *;
      `;

      await logAudit(client, auth.user, {
        accion: "eliminar",
        entidad: "prestamo",
        entidad_id: prestamoId,
        descripcion: `Eliminó préstamo #${prestamoId} (Monto: $${Number(deletedPrestamo.rows[0]?.monto ?? 0).toFixed(2)})`,
        detalles: {
          monto: deletedPrestamo.rows[0]?.monto,
          saldo: deletedPrestamo.rows[0]?.saldo,
        },
      });

      await client.sql`COMMIT`;

      return NextResponse.json(
        {
          message: "Préstamo eliminado exitosamente",
          prestamo: deletedPrestamo.rows[0],
        },
        { status: 200 }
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
    return handleApiError(error, "Error eliminando préstamo");
  } finally {
    client.release();
  }
}
