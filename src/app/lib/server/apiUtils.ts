import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "../authOptions";

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type AuthUser = {
  id: number | null;
  nombre: string;
  email: string;
};

export async function requireAuth(): Promise<NextResponse | null> {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  return null;
}

export async function requireAuthUser(): Promise<
  { ok: true; user: AuthUser } | { ok: false; response: NextResponse }
> {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "No autorizado" }, { status: 401 }),
    };
  }
  const rawId = (session.user as { id?: string | number }).id;
  const parsedId = parsePositiveInt(rawId);
  return {
    ok: true,
    user: {
      id: parsedId,
      nombre: session.user.name?.trim() || session.user.email?.trim() || "Administrador",
      email: session.user.email?.trim().toLowerCase() || "",
    },
  };
}

export function parsePositiveInt(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

export function parseOptionalPositiveInt(
  value: unknown
): { valid: true; value: number | null } | { valid: false } {
  if (value === null || value === undefined || value === "") {
    return { valid: true, value: null };
  }
  const parsed = parsePositiveInt(value);
  if (parsed === null) {
    return { valid: false };
  }
  return { valid: true, value: parsed };
}

export async function parseJsonBody<T = Record<string, unknown>>(
  request: Request
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  try {
    const data = (await request.json()) as T;
    if (!data || typeof data !== "object") {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Cuerpo de solicitud inválido" },
          { status: 400 }
        ),
      };
    }
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "JSON inválido en el cuerpo de la solicitud" },
        { status: 400 }
      ),
    };
  }
}

export function sanitizeLink(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

export function handleApiError(
  error: unknown,
  fallbackMessage: string
): NextResponse {
  if (error instanceof HttpError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status }
    );
  }

  console.error(fallbackMessage, error);

  const pgCode =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code)
      : undefined;

  if (pgCode === "23505") {
    return NextResponse.json(
      { error: "Ya existe un registro con estos datos" },
      { status: 409 }
    );
  }
  if (pgCode === "23503") {
    return NextResponse.json(
      { error: "No se puede completar la operación debido a registros relacionados" },
      { status: 409 }
    );
  }
  if (pgCode === "22P02" || pgCode === "22003" || pgCode === "23514") {
    return NextResponse.json(
      { error: "Datos inválidos o fuera de rango" },
      { status: 400 }
    );
  }

  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}
