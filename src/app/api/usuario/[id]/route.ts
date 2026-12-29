import { NextResponse } from "next/server";
import { sql } from "@vercel/postgres";
import { Usuario } from "@/app/lib/defintions";
import {
  handleApiError,
  parseJsonBody,
  parsePositiveInt,
  requireAuth,
  requireAuthUser,
} from "@/app/lib/server/apiUtils";
import { logAudit } from "@/app/lib/server/auditLog";
import bcrypt from "bcryptjs";
import { z } from "zod";

const updateUsuarioSchema = z.object({
  nombre_completo: z.string().trim().min(1, "El nombre completo es obligatorio"),
  email: z.string().trim().email("Email inválido"),
  password: z
    .string()
    .min(6, "La contraseña debe tener al menos 6 caracteres")
    .optional(),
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

    const data = await sql<Usuario>`
      SELECT id, nombre_completo, email, created_at, updated_at
      FROM usuario
      WHERE id = ${parsedId};
    `;

    if (data.rows.length === 0) {
      return NextResponse.json({ error: "Usuario not found" }, { status: 404 });
    }

    return NextResponse.json(data.rows[0]);
  } catch (error) {
    return handleApiError(error, "Error fetching usuario");
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthUser();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const parsedId = parsePositiveInt(id);
    if (!parsedId) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    const parsedBody = await parseJsonBody(request);
    if (!parsedBody.ok) return parsedBody.response;

    const validation = updateUsuarioSchema.safeParse(parsedBody.data);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || "Datos inválidos" },
        { status: 400 }
      );
    }

    const { nombre_completo, email, password } = validation.data;
    const normalizedEmail = email.toLowerCase();

    const data = password
      ? await sql<Usuario>`
          UPDATE usuario
          SET nombre_completo = ${nombre_completo},
              email = ${normalizedEmail},
              password = ${await bcrypt.hash(password, 10)},
              updated_at = now()
          WHERE id = ${parsedId}
          RETURNING id, nombre_completo, email, created_at, updated_at;
        `
      : await sql<Usuario>`
          UPDATE usuario
          SET nombre_completo = ${nombre_completo},
              email = ${normalizedEmail},
              updated_at = now()
          WHERE id = ${parsedId}
          RETURNING id, nombre_completo, email, created_at, updated_at;
        `;

    if (data.rows.length === 0) {
      return NextResponse.json({ error: "Usuario not found" }, { status: 404 });
    }

    await logAudit(null, auth.user, {
      accion: "editar",
      entidad: "usuario",
      entidad_id: parsedId,
      descripcion: `Editó usuario ${nombre_completo} (${normalizedEmail})${password ? " — contraseña actualizada" : ""}`,
      detalles: {
        nombre_completo,
        email: normalizedEmail,
        cambio_password: Boolean(password),
      },
    });

    return NextResponse.json(data.rows[0]);
  } catch (error) {
    return handleApiError(error, "Error updating usuario");
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthUser();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const parsedId = parsePositiveInt(id);
    if (!parsedId) {
      return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
    }

    if (auth.user.id === parsedId) {
      return NextResponse.json(
        { error: "No puedes eliminar tu propia cuenta activa." },
        { status: 400 }
      );
    }

    const totalRes = await sql<{ count: number }>`
      SELECT COUNT(*)::int AS count FROM usuario;
    `;
    if (Number(totalRes.rows[0]?.count ?? 0) <= 1) {
      return NextResponse.json(
        { error: "No se puede eliminar el último usuario administrador." },
        { status: 400 }
      );
    }

    const data = await sql<{ id: number; nombre_completo: string; email: string }>`
      DELETE FROM usuario
      WHERE id = ${parsedId}
      RETURNING id, nombre_completo, email;
    `;
    if (data.rows.length === 0) {
      return NextResponse.json({ error: "Usuario not found" }, { status: 404 });
    }

    await logAudit(null, auth.user, {
      accion: "eliminar",
      entidad: "usuario",
      entidad_id: parsedId,
      descripcion: `Eliminó usuario ${data.rows[0].nombre_completo} (${data.rows[0].email})`,
    });

    return NextResponse.json({ message: "Usuario deleted successfully" });
  } catch (error) {
    return handleApiError(error, "Error deleting usuario");
  }
}
