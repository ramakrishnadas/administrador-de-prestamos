import { NextResponse } from "next/server";
import { sql } from "@vercel/postgres";
import { Inversionista } from "@/app/lib/defintions";
import {
  handleApiError,
  parseJsonBody,
  parsePositiveInt,
  requireAuth,
} from "@/app/lib/server/apiUtils";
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

    const data = await sql<Inversionista>`
      SELECT * FROM inversionista WHERE id = ${parsedId};
    `;

    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Inversionista not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(data.rows[0]);
  } catch (error) {
    return handleApiError(error, "Error fetching inversionista");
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
      fecha_registro && fecha_registro.trim() !== "" ? fecha_registro : null;

    const data = await sql<Inversionista>`
      UPDATE inversionista
      SET nombre_completo = ${nombre_completo},
          email = ${normalizedEmail},
          fecha_registro = COALESCE(${fechaRegistro}, fecha_registro),
          saldo = ${saldo},
          updated_at = now()
      WHERE id = ${parsedId}
      RETURNING id, nombre_completo, email, fecha_registro, saldo;
    `;

    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Inversionista not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(data.rows[0]);
  } catch (error) {
    return handleApiError(error, "Error updating inversionista");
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
      DELETE FROM inversionista WHERE id = ${parsedId} RETURNING id;
    `;
    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Inversionista not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ message: "Inversionista deleted successfully" });
  } catch (error) {
    return handleApiError(error, "Error deleting inversionista");
  }
}
