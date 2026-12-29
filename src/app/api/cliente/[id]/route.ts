import { NextResponse } from "next/server";
import { sql } from "@vercel/postgres";
import { Cliente } from "@/app/lib/defintions";
import {
  handleApiError,
  parseJsonBody,
  parsePositiveInt,
  requireAuth,
  requireAuthUser,
  sanitizeLink,
} from "@/app/lib/server/apiUtils";
import { logAudit } from "@/app/lib/server/auditLog";
import { z } from "zod";

const clienteSchema = z.object({
  nombre_completo: z.string().trim().min(1, "El nombre completo es obligatorio"),
  nro_telefono: z.string().trim().min(1, "El número de teléfono es obligatorio"),
  direccion: z.string().optional().nullable(),
  email: z.string().trim().email("Email inválido").optional().nullable().or(z.literal("")),
  ocupacion: z.string().optional().nullable(),
  domicilio_laboral: z.string().optional().nullable(),
  link_comprobante: z.string().optional().nullable(),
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

    const data = await sql<Cliente>`
      SELECT * FROM cliente WHERE id = ${parsedId};
    `;

    if (data.rows.length === 0) {
      return NextResponse.json({ error: "Cliente not found" }, { status: 404 });
    }

    return NextResponse.json(data.rows[0]);
  } catch (error) {
    return handleApiError(error, "Error fetching cliente");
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

    const validation = clienteSchema.safeParse(parsedBody.data);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message || "Datos inválidos" },
        { status: 400 }
      );
    }

    const {
      nombre_completo,
      nro_telefono,
      direccion,
      email,
      ocupacion,
      domicilio_laboral,
      link_comprobante,
    } = validation.data;

    const safeLink =
      link_comprobante && link_comprobante.trim() !== ""
        ? sanitizeLink(link_comprobante)
        : "";
    if (safeLink === null) {
      return NextResponse.json(
        { error: "Enlace de comprobante inválido (debe usar http o https)" },
        { status: 400 }
      );
    }

    const normalizedEmail = email && email.trim() !== "" ? email.trim() : null;

    const data = await sql<Cliente>`
      UPDATE cliente
      SET nombre_completo = ${nombre_completo},
          nro_telefono = ${nro_telefono},
          direccion = ${direccion ?? ""},
          email = ${normalizedEmail},
          ocupacion = ${ocupacion ?? ""},
          domicilio_laboral = ${domicilio_laboral ?? ""},
          link_comprobante = ${safeLink},
          updated_at = now()
      WHERE id = ${parsedId}
      RETURNING id, nombre_completo, nro_telefono, direccion, email, ocupacion, domicilio_laboral, link_comprobante;
    `;

    if (data.rows.length === 0) {
      return NextResponse.json({ error: "Cliente not found" }, { status: 404 });
    }

    await logAudit(null, auth.user, {
      accion: "editar",
      entidad: "cliente",
      entidad_id: parsedId,
      descripcion: `Editó cliente ${nombre_completo}`,
      detalles: { nro_telefono, email: normalizedEmail },
    });

    return NextResponse.json(data.rows[0]);
  } catch (error) {
    return handleApiError(error, "Error updating cliente");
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

    const data = await sql<{ id: number; nombre_completo: string }>`
      DELETE FROM cliente WHERE id = ${parsedId} RETURNING id, nombre_completo;
    `;
    if (data.rows.length === 0) {
      return NextResponse.json({ error: "Cliente not found" }, { status: 404 });
    }

    await logAudit(null, auth.user, {
      accion: "eliminar",
      entidad: "cliente",
      entidad_id: parsedId,
      descripcion: `Eliminó cliente ${data.rows[0].nombre_completo}`,
    });

    return NextResponse.json({ message: "Cliente deleted successfully" });
  } catch (error) {
    return handleApiError(error, "Error deleting cliente");
  }
}
