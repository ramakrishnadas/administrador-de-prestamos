import { TipoPrestamo } from "@/app/lib/defintions";
import {
  handleApiError,
  parseJsonBody,
  requireAuth,
} from "@/app/lib/server/apiUtils";
import { sql } from "@vercel/postgres";
import { NextResponse } from "next/server";
import { z } from "zod";

const tipoPrestamoSchema = z.object({
  nombre: z.string().trim().min(1, "El nombre es obligatorio"),
  descripcion: z.string().optional().nullable(),
});

export async function GET() {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const data = await sql<TipoPrestamo>`
      SELECT * FROM tipo_prestamo ORDER BY id ASC;
    `;
    return NextResponse.json(data.rows);
  } catch (error) {
    return handleApiError(error, "Error fetching tipos de préstamo");
  }
}

export async function POST(request: Request) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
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
      INSERT INTO tipo_prestamo (nombre, descripcion)
      VALUES (${nombre}, ${descripcion ?? ""})
      RETURNING id, nombre, descripcion;
    `;
    return NextResponse.json(data.rows[0], { status: 201 });
  } catch (error) {
    return handleApiError(error, "Error creating tipo de préstamo");
  }
}
