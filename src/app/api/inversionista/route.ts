import { Inversionista } from "@/app/lib/defintions";
import {
  handleApiError,
  parseJsonBody,
  requireAuth,
} from "@/app/lib/server/apiUtils";
import { sql } from "@vercel/postgres";
import { NextResponse } from "next/server";
import { z } from "zod";

const inversionistaSchema = z.object({
  nombre_completo: z.string().trim().min(1, "El nombre completo es obligatorio"),
  email: z.string().trim().email("Email inválido").optional().nullable().or(z.literal("")),
  fecha_registro: z.string().optional().nullable(),
  saldo: z
    .union([z.number(), z.string()])
    .optional()
    .nullable()
    .transform((val) => {
      if (val === null || val === undefined || val === "") return 0;
      return typeof val === "number" ? val : parseFloat(val);
    })
    .refine((val) => !isNaN(val) && val >= 0, "Saldo inválido"),
});

export async function GET() {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const data = await sql<Inversionista>`
      SELECT * FROM inversionista ORDER BY id ASC;
    `;
    return NextResponse.json(data.rows);
  } catch (error) {
    return handleApiError(error, "Error fetching inversionista");
  }
}

export async function POST(request: Request) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const validation = inversionistaSchema.safeParse(parsedBody.data);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || "Datos inválidos" },
        { status: 400 }
      );
    }

    const { nombre_completo, email, fecha_registro, saldo } = validation.data;
    const normalizedEmail = email && email.trim() !== "" ? email.trim() : null;
    const fechaRegistro =
      fecha_registro && fecha_registro.trim() !== ""
        ? fecha_registro
        : new Date().toISOString().split("T")[0];

    const data = await sql<Inversionista>`
      INSERT INTO inversionista (nombre_completo, email, fecha_registro, saldo)
      VALUES (${nombre_completo}, ${normalizedEmail}, ${fechaRegistro}, ${saldo})
      RETURNING id, nombre_completo, email, fecha_registro, saldo;
    `;
    return NextResponse.json(data.rows[0], { status: 201 });
  } catch (error) {
    return handleApiError(error, "Error creating inversionista");
  }
}
