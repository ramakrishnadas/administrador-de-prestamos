"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { PagoBeneficiario } from "../lib/defintions";
import { formatCurrency } from "../lib/helpers";

type LiquidarBeneficiarioModalProps = {
  isOpen: boolean;
  onClose: () => void;
  payout: PagoBeneficiario | null;
  onSuccess: () => void;
};

type ModoLiquidacion = "pagado" | "reinvirtio" | "mixto";

export default function LiquidarBeneficiarioModal({
  isOpen,
  onClose,
  payout,
  onSuccess,
}: LiquidarBeneficiarioModalProps) {
  const [modo, setModo] = useState<ModoLiquidacion>("pagado");
  const [destinoCapital, setDestinoCapital] = useState<"pagado" | "saldo">(
    "saldo"
  );
  const [destinoGanancia, setDestinoGanancia] = useState<"pagado" | "saldo">(
    "pagado"
  );
  const [metodoDePago, setMetodoDePago] = useState("transferencia");
  const [fechaPago, setFechaPago] = useState(format(new Date(), "yyyy-MM-dd"));
  const [referencia, setReferencia] = useState("");
  const [notas, setNotas] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && payout) {
      setModo("pagado");
      setDestinoCapital("saldo");
      setDestinoGanancia("pagado");
      setMetodoDePago("transferencia");
      setFechaPago(format(new Date(), "yyyy-MM-dd"));
      setReferencia("");
      setNotas(payout.notas || "");
      setError(null);
    }
  }, [isOpen, payout]);

  if (!isOpen || !payout) return null;

  const isInversionista = payout.tipo_beneficiario === "inversionista";
  const montoCapital = parseFloat(payout.monto_capital || "0") || 0;
  const montoGanancia = parseFloat(payout.monto_ganancia || "0") || 0;
  const montoTotal = parseFloat(payout.monto_total || "0") || 0;
  const hasBothComponents = montoCapital > 0 && montoGanancia > 0;

  const cashOutAmount = (() => {
    if (!isInversionista || modo === "pagado") return montoTotal;
    if (modo === "reinvirtio") return 0;
    return (
      (destinoCapital === "pagado" ? montoCapital : 0) +
      (destinoGanancia === "pagado" ? montoGanancia : 0)
    );
  })();

  const toSaldoAmount = Math.max(
    0,
    Math.round((montoTotal - cashOutAmount) * 100) / 100
  );
  const needsPaymentMethod = cashOutAmount > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);

    if (needsPaymentMethod && !metodoDePago.trim()) {
      setError("Selecciona un método de pago.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/pago-beneficiario/${payout.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "liquidar",
          modo: isInversionista ? modo : "pagado",
          destino_capital:
            modo === "mixto" ? destinoCapital : undefined,
          destino_ganancia:
            modo === "mixto" ? destinoGanancia : undefined,
          metodo_de_pago: needsPaymentMethod ? metodoDePago : "",
          fecha_pago: fechaPago,
          referencia,
          notas,
        }),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "Error al liquidar el pago");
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
      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-xl w-full max-w-xl relative max-h-[90vh] overflow-y-auto p-6 lg:p-8">
        <div className="flex items-start justify-between border-b border-gray-200 pb-4 mb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                  isInversionista
                    ? "bg-blue-50 text-blue-700 border-blue-200"
                    : "bg-purple-50 text-purple-700 border-purple-200"
                }`}
              >
                {isInversionista ? "Inversionista" : "Intermediario"}
              </span>
              <span className="text-xs text-gray-500">
                Préstamo #{payout.id_prestamo}
                {payout.numero_cuota ? ` · Cuota #${payout.numero_cuota}` : ""}
              </span>
            </div>
            <h2 className="text-xl font-bold text-gray-900">
              Liquidar a {payout.beneficiario_nombre}
            </h2>
            {payout.cliente_nombre && (
              <p className="text-xs text-gray-500 mt-0.5">
                Cliente: {payout.cliente_nombre}
              </p>
            )}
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

        {/* Desglose de montos */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-3">
            <p className="text-[11px] font-medium uppercase text-gray-500">
              Capital
            </p>
            <p className="text-base font-bold text-gray-900 mt-0.5">
              {formatCurrency(montoCapital)}
            </p>
          </div>
          <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-3">
            <p className="text-[11px] font-medium uppercase text-gray-500">
              {isInversionista ? "Ganancia" : "Comisión"}
            </p>
            <p className="text-base font-bold text-green-700 mt-0.5">
              {formatCurrency(montoGanancia)}
            </p>
          </div>
          <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3">
            <p className="text-[11px] font-medium uppercase text-blue-700">
              Total
            </p>
            <p className="text-base font-bold text-blue-800 mt-0.5">
              {formatCurrency(montoTotal)}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Opciones de destino para inversionistas */}
          {isInversionista && (
            <div className="space-y-3">
              <label className="block text-sm font-medium text-gray-700">
                ¿Cómo deseas liquidar este monto?
              </label>

              <div
                className={`grid grid-cols-1 ${
                  hasBothComponents ? "sm:grid-cols-3" : "sm:grid-cols-2"
                } gap-2.5`}
              >
                <button
                  type="button"
                  onClick={() => setModo("pagado")}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    modo === "pagado"
                      ? "bg-green-50 border-green-500 ring-1 ring-green-500"
                      : "bg-white border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <p className="text-sm font-semibold text-gray-900">
                    Pagar todo
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Transferir o entregar el 100% al inversionista.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setModo("reinvirtio")}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    modo === "reinvirtio"
                      ? "bg-blue-50 border-blue-500 ring-1 ring-blue-500"
                      : "bg-white border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <p className="text-sm font-semibold text-gray-900">
                    Reinvertir todo
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Sumar el 100% al saldo disponible del inversionista.
                  </p>
                </button>

                {hasBothComponents && (
                  <button
                    type="button"
                    onClick={() => setModo("mixto")}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      modo === "mixto"
                        ? "bg-indigo-50 border-indigo-500 ring-1 ring-indigo-500"
                        : "bg-white border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    <p className="text-sm font-semibold text-gray-900">Mixto</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Elegir destino separado para capital y ganancia.
                    </p>
                  </button>
                )}
              </div>

              {modo === "mixto" && hasBothComponents && (
                <div className="bg-indigo-50/50 border border-indigo-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Capital ({formatCurrency(montoCapital)})
                    </label>
                    <select
                      value={destinoCapital}
                      onChange={(e) =>
                        setDestinoCapital(e.target.value as "pagado" | "saldo")
                      }
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white text-black focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    >
                      <option value="saldo">Devolver a saldo disponible</option>
                      <option value="pagado">Pagar al inversionista</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Ganancia ({formatCurrency(montoGanancia)})
                    </label>
                    <select
                      value={destinoGanancia}
                      onChange={(e) =>
                        setDestinoGanancia(e.target.value as "pagado" | "saldo")
                      }
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white text-black focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    >
                      <option value="pagado">Pagar al inversionista</option>
                      <option value="saldo">Reinvertir en saldo disponible</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Live summary of cash vs balance */}
              <div className="bg-gray-50 border border-gray-200 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-gray-600">
                  Pago en efectivo/transferencia:{" "}
                  <strong className="text-gray-900">
                    {formatCurrency(cashOutAmount)}
                  </strong>
                </span>
                <span className="text-gray-600">
                  Abono a saldo disponible:{" "}
                  <strong className="text-blue-700">
                    {formatCurrency(toSaldoAmount)}
                  </strong>
                </span>
              </div>
            </div>
          )}

          {/* Detalles de pago */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {needsPaymentMethod && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Método de Pago
                </label>
                <select
                  value={metodoDePago}
                  onChange={(e) => setMetodoDePago(e.target.value)}
                  required
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
                >
                  <option value="transferencia">Transferencia</option>
                  <option value="efectivo">Efectivo</option>
                  <option value="cheque">Cheque</option>
                  <option value="tarjeta">Tarjeta</option>
                </select>
              </div>
            )}

            <div className={needsPaymentMethod ? "" : "sm:col-span-2"}>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fecha de Liquidación
              </label>
              <input
                type="date"
                required
                value={fechaPago}
                onChange={(e) => setFechaPago(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Referencia / Comprobante
              </label>
              <input
                type="text"
                value={referencia}
                onChange={(e) => setReferencia(e.target.value)}
                placeholder="Ej. LIQ-2026-001"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notas
              </label>
              <input
                type="text"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Opcional..."
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm"
              />
            </div>
          </div>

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
              disabled={loading}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-sm cursor-pointer disabled:bg-gray-300"
            >
              {loading ? "Procesando..." : "Confirmar Liquidación"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
