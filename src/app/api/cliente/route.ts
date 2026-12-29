import { Cliente } from "@/app/lib/defintions";
import {
  handleApiError,
  parseJsonBody,
  requireAuth,
  requireAuthUser,
  sanitizeLink,
} from "@/app/lib/server/apiUtils";
import { logAudit } from "@/app/lib/server/auditLog";
import { sql } from "@vercel/postgres";
import { NextResponse } from "next/server";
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

export async function GET() {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const data = await sql<Cliente>`
      SELECT * FROM cliente ORDER BY id ASC;
    `;
    return NextResponse.json(data.rows);
  } catch (error) {
    return handleApiError(error, "Error fetching clientes");
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthUser();
  if (!auth.ok) return auth.response;

  try {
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
      INSERT INTO cliente (nombre_completo, nro_telefono, direccion, email, ocupacion, domicilio_laboral, link_comprobante)
      VALUES (${nombre_completo}, ${nro_telefono}, ${direccion ?? ""}, ${normalizedEmail}, ${ocupacion ?? ""}, ${domicilio_laboral ?? ""}, ${safeLink})
      RETURNING id, nombre_completo, nro_telefono, direccion, email, ocupacion, domicilio_laboral, link_comprobante;
    `;
    const created = data.rows[0];
    await logAudit(null, auth.user, {
      accion: "crear",
      entidad: "cliente",
      entidad_id: created.id,
      descripcion: `Creó cliente ${nombre_completo}`,
      detalles: { nro_telefono, email: normalizedEmail },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Error creating cliente");
  }
}
