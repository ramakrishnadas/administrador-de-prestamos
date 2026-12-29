import { NextResponse } from "next/server";
import { db } from "@vercel/postgres";
import {
  handleApiError,
  HttpError,
  parsePositiveInt,
  requireAuth,
} from "@/app/lib/server/apiUtils";

export async function DELETE(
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

    await client.sql`BEGIN`;

    try {
      const prestamoExists = await client.sql`
        SELECT id FROM prestamo WHERE id = ${prestamoId} FOR UPDATE;
      `;

      if (prestamoExists.rows.length === 0) {
        throw new HttpError(404, "Préstamo no encontrado");
      }

      // Delete in dependency order: cronograma_pagos references pago(id)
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
