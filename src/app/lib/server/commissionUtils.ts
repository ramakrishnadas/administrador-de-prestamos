import { TipoComisionIntermediario } from "../defintions";
import { HttpError } from "./apiUtils";

const ALLOWED_COMMISSION_TYPES = new Set<TipoComisionIntermediario>([
  "primera_cuota_interes",
  "porcentaje_interes",
  "porcentaje_monto",
  "monto_fijo",
]);

export function parseIntermediarioCommission(
  intermediarioId: number | null,
  rawTipo: unknown,
  rawValor: unknown
): {
  tipo: TipoComisionIntermediario | null;
  valor: number | null;
} {
  if (!intermediarioId) {
    return { tipo: null, valor: null };
  }

  const tipoStr =
    rawTipo !== null && rawTipo !== undefined ? String(rawTipo).trim() : "";

  if (!tipoStr) {
    return { tipo: null, valor: null };
  }

  if (!ALLOWED_COMMISSION_TYPES.has(tipoStr as TipoComisionIntermediario)) {
    throw new HttpError(400, "Tipo de comisión de intermediario inválido");
  }

  const tipo = tipoStr as TipoComisionIntermediario;

  if (tipo === "primera_cuota_interes") {
    return { tipo, valor: null };
  }

  const valorNum = parseFloat(String(rawValor ?? ""));
  if (isNaN(valorNum) || valorNum <= 0) {
    throw new HttpError(
      400,
      "El valor de la comisión de intermediario debe ser mayor a 0"
    );
  }

  if (tipo === "porcentaje_interes" || tipo === "porcentaje_monto") {
    if (valorNum > 100) {
      throw new HttpError(
        400,
        "El porcentaje de comisión de intermediario no puede superar 100%"
      );
    }
    return {
      tipo,
      valor: Math.round((valorNum / 100) * 10000) / 10000,
    };
  }

  // monto_fijo
  return {
    tipo,
    valor: Math.round(valorNum * 100) / 100,
  };
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
