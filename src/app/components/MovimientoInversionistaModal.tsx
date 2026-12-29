"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { formatCurrency } from "../lib/helpers";

export type ManualMovimientoTipo = "deposito" | "retiro" | "ajuste";

type MovimientoInversionistaModalProps = {
  isOpen: boolean;
  onClose: () => void;
  inversionistaId: number;
  inversionistaNombre: string;
  saldoDisponible: number;
  initialTipo?: ManualMovimientoTipo;
  onSuccess: () => void;
};

export default function MovimientoInversionistaModal({
  isOpen,
  onClose,
  inversionistaId,
  inversionistaNombre,
  saldoDisponible,
  initialTipo = "deposito",
  onSuccess,
}: MovimientoInversionistaModalProps) {
  const [tipo, setTipo] = useState<ManualMovimientoTipo>(initialTipo);
  const [monto, setMonto] = useState("");
  const [metodoDePago, setMetodoDePago] = useState("transferencia");
  const [referencia, setReferencia] = useState("");
  const [fecha, setFecha] = useState(format(new Date(), "yyyy-MM-dd"));
  const [notas, setNotas] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTipo(initialTipo);
      setMonto("");
      setMetodoDePago("transferencia");
      setReferencia("");
      setFecha(format(new Date(), "yyyy-MM-dd"));
      setNotas("");
      setError(null);
    }
  }, [isOpen, initialTipo]);

  if (!isOpen) return null;

  const montoNum = parseFloat(monto);
  const projectedSaldo = isNaN(montoNum)
    ? saldoDisponible
    : tipo === "deposito"
    ? saldoDisponible + montoNum
    : tipo === "retiro"
    ? saldoDisponible - montoNum
    : saldoDisponible + montoNum;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);

    if (isNaN(montoNum)) {
      setError("Ingresa un monto válido.");
      return;
    }
    if (tipo === "ajuste") {
      if (montoNum === 0) {
        setError("El monto del ajuste no puede ser 0.");
        return;
      }
    } else if (montoNum <= 0) {
      setError("El monto debe ser mayor a 0.");
      return;
    }

    if (projectedSaldo < -0.001) {
      setError(
        `El saldo disponible (${formatCurrency(saldoDisponible)}) es insuficiente para esta operación.`
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/movimiento-inversionista", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_inversionista: inversionistaId,
          tipo,
          monto: montoNum,
          metodo_de_pago: metodoDePago,
          referencia,
          fecha,
          notas,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "Error al registrar el movimiento");
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-xl w-full max-w-lg relative max-h-[90vh] overflow-y-auto p-6 lg:p-8">
        <div className="flex items-start justify-between border-b border-gray-200 pb-4 mb-6">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {tipo === "deposito"
                ? "Registrar Depósito de Capital"
                : tipo === "retiro"
                ? "Registrar Retiro de Capital"
                : "Registrar Ajuste de Saldo"}
            </h2>
            <p className="text-sm text-gray-500 mt-1">{inversionistaNombre}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            title="Cerrar"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Tipo */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Tipo de Movimiento
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "deposito", label: "Depósito" },
                  { id: "retiro", label: "Retiro" },
                  { id: "ajuste", label: "Ajuste" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTipo(opt.id);
                    setError(null);
                  }}
                  className={`px-3 py-2 rounded-lg text-sm font-semibold border transition-all cursor-pointer ${
                    tipo === opt.id
                      ? opt.id === "deposito"
                        ? "bg-green-50 border-green-500 text-green-700"
                        : opt.id === "retiro"
                        ? "bg-red-50 border-red-500 text-red-700"
                        : "bg-blue-50 border-blue-500 text-blue-700"
                      : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Current & Projected Balance Banner */}
          <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-3.5 flex items-center justify-between text-sm">
            <div>
              <p className="text-xs text-gray-500">Saldo disponible actual</p>
              <p className="font-bold text-gray-900">
                {formatCurrency(saldoDisponible)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-500">Nuevo saldo proyectado</p>
              <p
                className={`font-bold ${
                  projectedSaldo < 0 ? "text-red-600" : "text-blue-700"
                }`}
              >
                {formatCurrency(projectedSaldo)}
              </p>
            </div>
          </div>

          {/* Monto & Fecha */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {tipo === "ajuste" ? "Monto (+ o -)" : "Monto"}
              </label>
              <div className="relative rounded-lg shadow-sm">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <span className="text-gray-400 text-sm">$</span>
                </div>
                <input
                  type="number"
                  step="0.01"
                  min={tipo === "ajuste" ? undefined : "0.01"}
                  required
                  placeholder="0.00"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg pl-7 pr-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
                />
              </div>
              {tipo === "ajuste" && (
                <p className="text-xs text-gray-400 mt-1">
                  Usa signo negativo para restar del saldo.
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fecha
              </label>
              <input
                type="date"
                required
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
              />
            </div>
          </div>

          {/* Método & Referencia */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Método de Pago
              </label>
              <select
                value={metodoDePago}
                onChange={(e) => setMetodoDePago(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
              >
                <option value="transferencia">Transferencia</option>
                <option value="efectivo">Efectivo</option>
                <option value="cheque">Cheque</option>
                <option value="tarjeta">Tarjeta</option>
                <option value="">Otro / N/A</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Referencia / Folio
              </label>
              <input
                type="text"
                value={referencia}
                onChange={(e) => setReferencia(e.target.value)}
                placeholder="Ej. DEP-2026-001"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
              />
            </div>
          </div>

          {/* Notas */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notas
            </label>
            <textarea
              rows={2}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Descripción opcional del movimiento..."
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
            />
          </div>

          {/* Footer */}
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || projectedSaldo < -0.001}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-sm cursor-pointer disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              {loading ? "Guardando..." : "Guardar Movimiento"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
