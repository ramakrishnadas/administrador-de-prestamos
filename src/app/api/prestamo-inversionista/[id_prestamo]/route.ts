import { NextResponse } from "next/server";
import { sql } from "@vercel/postgres";
import { PrestamoInversionista } from "@/app/lib/defintions";
import {
  handleApiError,
  parseJsonBody,
  parsePositiveInt,
  requireAuth,
} from "@/app/lib/server/apiUtils";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id_prestamo: string }> }
) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const { id_prestamo } = await params;
    const prestamoId = parsePositiveInt(id_prestamo);
    if (!prestamoId) {
      return NextResponse.json(
        { error: "Invalid id_prestamo" },
        { status: 400 }
      );
    }

    const data = await sql<PrestamoInversionista>`
      SELECT pi.*, i.nombre_completo, i.email
      FROM prestamo_inversionista pi
      LEFT JOIN inversionista i ON pi.id_inversionista = i.id
      WHERE pi.id_prestamo = ${prestamoId}
      ORDER BY pi.id_inversionista ASC;
    `;

    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Prestamo-Inversionista not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(data.rows);
  } catch (error) {
    return handleApiError(error, "Error fetching prestamo-inversionista");
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id_prestamo: string }> }
) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const { id_prestamo } = await params;
    const prestamoId = parsePositiveInt(id_prestamo);
    if (!prestamoId) {
      return NextResponse.json(
        { error: "Invalid id_prestamo" },
        { status: 400 }
      );
    }

    const parsedBody = await parseJsonBody<{
      id_inversionista?: unknown;
      monto_invertido?: unknown;
      ganancia_inversionista?: unknown;
      ganancia_administrador?: unknown;
    }>(request);
    if (!parsedBody.ok) return parsedBody.response;

    const {
      id_inversionista,
      monto_invertido,
      ganancia_inversionista,
      ganancia_administrador,
    } = parsedBody.data;

    const inversionistaId = parsePositiveInt(id_inversionista);
    const montoInv = parseFloat(String(monto_invertido ?? ""));
    const ganInv = parseFloat(String(ganancia_inversionista ?? ""));
    const ganAdm = parseFloat(String(ganancia_administrador ?? ""));

    if (
      !inversionistaId ||
      isNaN(montoInv) ||
      montoInv <= 0 ||
      isNaN(ganInv) ||
      ganInv < 0 ||
      isNaN(ganAdm) ||
      ganAdm < 0
    ) {
      return NextResponse.json(
        { error: "Datos de prestamo-inversionista inválidos" },
        { status: 400 }
      );
    }

    const data = await sql<PrestamoInversionista>`
      INSERT INTO prestamo_inversionista (
        id_prestamo, id_inversionista, monto_invertido, saldo_invertido,
        ganancia_inversionista, ganancia_administrador
      )
      VALUES (${prestamoId}, ${inversionistaId}, ${montoInv}, ${montoInv}, ${ganInv}, ${ganAdm})
      RETURNING *;
    `;

    return NextResponse.json(data.rows[0], { status: 201 });
  } catch (error) {
    return handleApiError(error, "Error creating prestamo-inversionista");
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id_prestamo: string }> }
) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const { id_prestamo } = await params;
    const prestamoId = parsePositiveInt(id_prestamo);
    if (!prestamoId) {
      return NextResponse.json(
        { error: "Invalid id_prestamo" },
        { status: 400 }
      );
    }

    const parsedBody = await parseJsonBody<{
      id_inversionista?: unknown;
      monto_invertido?: unknown;
      ganancia_inversionista?: unknown;
      ganancia_administrador?: unknown;
    }>(request);
    if (!parsedBody.ok) return parsedBody.response;

    const {
      id_inversionista,
      monto_invertido,
      ganancia_inversionista,
      ganancia_administrador,
    } = parsedBody.data;

    const inversionistaId = parsePositiveInt(id_inversionista);
    const montoInv = parseFloat(String(monto_invertido ?? ""));
    const ganInv = parseFloat(String(ganancia_inversionista ?? ""));
    const ganAdm = parseFloat(String(ganancia_administrador ?? ""));

    if (
      !inversionistaId ||
      isNaN(montoInv) ||
      montoInv <= 0 ||
      isNaN(ganInv) ||
      ganInv < 0 ||
      isNaN(ganAdm) ||
      ganAdm < 0
    ) {
      return NextResponse.json(
        { error: "Datos de prestamo-inversionista inválidos" },
        { status: 400 }
      );
    }

    const data = await sql<PrestamoInversionista>`
      UPDATE prestamo_inversionista
      SET monto_invertido = ${montoInv},
          ganancia_inversionista = ${ganInv},
          ganancia_administrador = ${ganAdm}
      WHERE id_prestamo = ${prestamoId} AND id_inversionista = ${inversionistaId}
      RETURNING *;
    `;

    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Prestamo-Inversionista not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(data.rows[0], { status: 200 });
  } catch (error) {
    return handleApiError(error, "Error updating prestamo-inversionista");
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id_prestamo: string }> }
) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const { id_prestamo } = await params;
    const prestamoId = parsePositiveInt(id_prestamo);
    if (!prestamoId) {
      return NextResponse.json(
        { error: "Invalid id_prestamo" },
        { status: 400 }
      );
    }

    const url = new URL(request.url);
    let inversionistaId = parsePositiveInt(
      url.searchParams.get("id_inversionista")
    );

    if (!inversionistaId) {
      const parsedBody = await parseJsonBody<{ id_inversionista?: unknown }>(
        request
      );
      if (parsedBody.ok) {
        inversionistaId = parsePositiveInt(parsedBody.data.id_inversionista);
      }
    }

    if (!inversionistaId) {
      return NextResponse.json(
        { error: "Invalid id_inversionista" },
        { status: 400 }
      );
    }

    const data = await sql`
      DELETE FROM prestamo_inversionista
      WHERE id_prestamo = ${prestamoId} AND id_inversionista = ${inversionistaId}
      RETURNING id_prestamo, id_inversionista;
    `;

    if (data.rows.length === 0) {
      return NextResponse.json(
        { error: "Prestamo-Inversionista not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Prestamo-Inversionista deleted successfully",
    });
  } catch (error) {
    return handleApiError(error, "Error deleting prestamo-inversionista");
  }
}
