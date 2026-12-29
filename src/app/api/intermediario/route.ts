import { Intermediario } from "@/app/lib/defintions";
import {
  handleApiError,
  parseJsonBody,
  requireAuth,
} from "@/app/lib/server/apiUtils";
import { sql } from "@vercel/postgres";
import { NextResponse } from "next/server";
import { z } from "zod";

const intermediarioSchema = z.object({
  nombre_completo: z.string().trim().min(1, "El nombre completo es obligatorio"),
  nro_telefono: z.string().trim().min(1, "El número de teléfono es obligatorio"),
  email: z.string().trim().email("Email inválido").optional().nullable().or(z.literal("")),
});

export async function GET() {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const data = await sql<Intermediario>`
      SELECT * FROM intermediario ORDER BY id ASC;
    `;
    return NextResponse.json(data.rows);
  } catch (error) {
    return handleApiError(error, "Error fetching intermediarios");
  }
}

export async function POST(request: Request) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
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
      INSERT INTO intermediario (nombre_completo, nro_telefono, email)
      VALUES (${nombre_completo}, ${nro_telefono}, ${normalizedEmail})
      RETURNING id, nombre_completo, nro_telefono, email;
    `;
    return NextResponse.json(data.rows[0], { status: 201 });
  } catch (error) {
    return handleApiError(error, "Error creating intermediario");
  }
}
