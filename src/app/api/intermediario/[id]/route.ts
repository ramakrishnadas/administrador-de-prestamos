import { NextResponse } from "next/server";
import { sql } from "@vercel/postgres";
import { Intermediario } from "@/app/lib/defintions";
import {
  handleApiError,
  parseJsonBody,
  parsePositiveInt,
  requireAuth,
} from "@/app/lib/server/apiUtils";
import { z } from "zod";

const intermediarioSchema = z.object({
  nombre_completo: z.string().trim().min(1, "El nombre completo es obligatorio"),
  nro_telefono: z.string().trim().min(1, "El número de teléfono es obligatorio"),
  email: z.string().trim().email("Email inválido").optional().nullable().or(z.literal("")),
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

    const data = await sql<Intermediario>`
      SELECT * FROM intermediario WHERE id = ${parsedId};
    `;

    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Intermediario not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(data.rows[0]);
  } catch (error) {
    return handleApiError(error, "Error fetching intermediario");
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

    const validation = intermediarioSchema.safeParse(parsedBody.data);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || "Datos inválidos" },
        { status: 400 }
      );
    }

    const { nombre_completo, nro_telefono, email } = validation.data;
    const normalizedEmail = email && email.trim() !== "" ? email.trim() : null;

    const data = await sql<Intermediario>`
      UPDATE intermediario
      SET nombre_completo = ${nombre_completo},
          nro_telefono = ${nro_telefono},
          email = ${normalizedEmail},
          updated_at = now()
      WHERE id = ${parsedId}
      RETURNING id, nombre_completo, nro_telefono, email;
    `;

    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Intermediario not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(data.rows[0]);
  } catch (error) {
    return handleApiError(error, "Error updating intermediario");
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
      DELETE FROM intermediario WHERE id = ${parsedId} RETURNING id;
    `;
    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Intermediario not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ message: "Intermediario deleted successfully" });
  } catch (error) {
    return handleApiError(error, "Error deleting intermediario");
  }
}
