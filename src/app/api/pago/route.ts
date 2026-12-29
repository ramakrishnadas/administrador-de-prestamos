import { Pago } from "@/app/lib/defintions";
import {
  handleApiError,
  parseJsonBody,
  parsePositiveInt,
  requireAuth,
} from "@/app/lib/server/apiUtils";
import { sql } from "@vercel/postgres";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const url = new URL(request.url);
    const limitParam = url.searchParams.get("limit");
    const parsedLimit = limitParam ? parsePositiveInt(limitParam) : null;
    if (limitParam && !parsedLimit) {
      return NextResponse.json({ error: "Parámetro limit inválido" }, { status: 400 });
    }
    const safeLimit = parsedLimit ? Math.min(parsedLimit, 5000) : 2000;

    const data = await sql<Pago>`
      SELECT * FROM pago
      ORDER BY fecha DESC, id DESC
      LIMIT ${safeLimit};
    `;
    return NextResponse.json(data.rows);
  } catch (error) {
    return handleApiError(error, "Error fetching pago");
  }
}

export async function POST(request: Request) {
  const authError = await requireAuth();
  if (authError) return authError;

  try {
    const parsedBody = await parseJsonBody<{
      id_prestamo?: unknown;
      metodo_de_pago?: unknown;
      monto_total?: unknown;
      monto_capital?: unknown;
      monto_interes?: unknown;
      fecha?: unknown;
    }>(request);
    if (!parsedBody.ok) return parsedBody.response;

    const {
      id_prestamo,
      metodo_de_pago,
      monto_total,
      monto_capital,
      monto_interes,
      fecha,
    } = parsedBody.data;

    const prestamoId = parsePositiveInt(id_prestamo);
    if (!prestamoId) {
      return NextResponse.json(
        { error: "Invalid id_prestamo" },
        { status: 400 }
      );
    }

    const metodo = String(metodo_de_pago ?? "").trim();
    const totalNum = parseFloat(String(monto_total ?? ""));
    const capitalNum = parseFloat(String(monto_capital ?? "0"));
    const interesNum = parseFloat(String(monto_interes ?? "0"));

    if (
      !metodo ||
      isNaN(totalNum) ||
      totalNum <= 0 ||
      isNaN(capitalNum) ||
      capitalNum < 0 ||
      isNaN(interesNum) ||
      interesNum < 0
    ) {
      return NextResponse.json(
        { error: "Datos de pago inválidos" },
        { status: 400 }
      );
    }

    const fechaPago =
      typeof fecha === "string" && fecha.trim() !== ""
        ? fecha
        : new Date().toISOString().split("T")[0];

    const data = await sql<Pago>`
      INSERT INTO pago (id_prestamo, metodo_de_pago, monto_total, monto_capital, monto_interes, fecha)
      VALUES (${prestamoId}, ${metodo}, ${totalNum}, ${capitalNum}, ${interesNum}, ${fechaPago})
      RETURNING id, id_prestamo, metodo_de_pago, monto_total, monto_capital, monto_interes, fecha;
    `;
    return NextResponse.json(data.rows[0], { status: 201 });
  } catch (error) {
    return handleApiError(error, "Error creating pago");
  }
}
