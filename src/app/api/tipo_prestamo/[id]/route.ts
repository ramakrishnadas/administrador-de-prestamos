import { NextResponse } from "next/server";
import { sql } from "@vercel/postgres";
import { TipoPrestamo } from "@/app/lib/defintions";
import {
  handleApiError,
  parseJsonBody,
  parsePositiveInt,
  requireAuth,
} from "@/app/lib/server/apiUtils";
import { z } from "zod";

const tipoPrestamoSchema = z.object({
  nombre: z.string().trim().min(1, "El nombre es obligatorio"),
  descripcion: z.string().optional().nullable(),
});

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

    const data = await sql<TipoPrestamo>`
      SELECT * FROM tipo_prestamo WHERE id = ${parsedId};
    `;

    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Tipo de préstamo not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(data.rows[0]);
  } catch (error) {
    return handleApiError(error, "Error fetching tipo de préstamo");
  }
}

export async function PUT(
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

    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const validation = tipoPrestamoSchema.safeParse(parsedBody.data);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || "Datos inválidos" },
        { status: 400 }
      );
    }

    const { nombre, descripcion } = validation.data;
    const data = await sql<TipoPrestamo>`
      UPDATE tipo_prestamo
      SET nombre = ${nombre}, descripcion = ${descripcion ?? ""}
      WHERE id = ${parsedId}
      RETURNING id, nombre, descripcion;
    `;

    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Tipo de préstamo not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(data.rows[0]);
  } catch (error) {
    return handleApiError(error, "Error updating tipo de préstamo");
  }
}

export async function DELETE(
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

    const data = await sql`
      DELETE FROM tipo_prestamo WHERE id = ${parsedId} RETURNING id;
    `;
    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Tipo de préstamo not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Tipo de préstamo deleted successfully",
    });
  } catch (error) {
    return handleApiError(error, "Error deleting tipo de préstamo");
  }
}
