import { Usuario } from "@/app/lib/defintions";
import {
  handleApiError,
  parseJsonBody,
  requireAuth,
} from "@/app/lib/server/apiUtils";
import { sql } from "@vercel/postgres";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";

const createUsuarioSchema = z.object({
  nombre_completo: z.string().trim().min(1, "El nombre completo es obligatorio"),
  email: z.string().trim().email("Email inválido"),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
});

export async function GET() {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const data = await sql<Usuario>`
      SELECT id, nombre_completo, email, created_at, updated_at
      FROM usuario
      ORDER BY id ASC;
    `;
    return NextResponse.json(data.rows);
  } catch (error) {
    return handleApiError(error, "Error fetching usuarios");
  }
}

export async function POST(request: Request) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const validation = createUsuarioSchema.safeParse(parsedBody.data);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || "Datos inválidos" },
        { status: 400 }
      );
    }

    const { nombre_completo, email, password } = validation.data;
    const normalizedEmail = email.toLowerCase();
    const hashedPassword = await bcrypt.hash(password, 10);

    const data = await sql<Usuario>`
      INSERT INTO usuario (nombre_completo, email, password)
      VALUES (${nombre_completo}, ${normalizedEmail}, ${hashedPassword})
      RETURNING id, nombre_completo, email, created_at, updated_at;
    `;
    return NextResponse.json(data.rows[0], { status: 201 });
  } catch (error) {
    return handleApiError(error, "Error creating usuario");
  }
}
