import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Inversionista,
  PrestamoInversionistaWithDetails,
} from "../lib/defintions";
import { fetchInversionistas, formatCurrency } from "../lib/helpers";
import { EntityModal } from "./EntityModal";
import InversionistaForm from "./InversionistaForm";

export function InversionistaEntryModal({
  onSave,
  onCancel,
  excludeIds = [],
}: {
  onSave: (entry: PrestamoInversionistaWithDetails) => void;
  onCancel: () => void;
  excludeIds?: number[];
}) {
  const queryClient = useQueryClient();
  const { data: existingInversionistas = [], isError } = useQuery({
    queryKey: ["inversionista"],
    queryFn: fetchInversionistas,
  });

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showInversionistaModal, setShowInversionistaModal] = useState(false);

  const [monto, setMonto] = useState("");
  const [gananciaInv, setGananciaInv] = useState("100");
  const [gananciaAdm, setGananciaAdm] = useState("0");
  const [error, setError] = useState<string | null>(null);

  const availableInversionistas = existingInversionistas.filter(
    (inv) => !excludeIds.includes(inv.id)
  );

  const selectedInversionista = existingInversionistas.find(
    (i) => i.id === selectedId
  );
  const saldoDisponible = selectedInversionista
    ? parseFloat(
        selectedInversionista.saldo_disponible ??
          selectedInversionista.saldo ??
          "0"
      ) || 0
    : 0;
  const parsedMonto = parseFloat(monto);
  const exceedsSaldo =
    Boolean(selectedInversionista) &&
    !isNaN(parsedMonto) &&
    parsedMonto > saldoDisponible + 0.001;

  const handleInversionistaSave = (newInversionista: Inversionista) => {
    queryClient.invalidateQueries({ queryKey: ["inversionista"] });
    setSelectedId(newInversionista.id);
    setShowInversionistaModal(false);
  };

  const roundTenth = (num: number) => Math.round(num * 10) / 10;

  const handleGananciaInvChange = (value: string) => {
    if (value === "") {
      setGananciaInv("");
      setGananciaAdm("100");
      return;
    }
    const numValue = parseFloat(value);
    if (isNaN(numValue)) return;

    if (numValue >= 100) {
      setGananciaInv("100");
      setGananciaAdm("0");
    } else if (numValue <= 0) {
      setGananciaInv("0");
      setGananciaAdm("100");
    } else {
      setGananciaInv(value);
      setGananciaAdm(String(roundTenth(100 - numValue)));
    }
  };

  const handleGananciaAdmChange = (value: string) => {
    if (value === "") {
      setGananciaAdm("");
      setGananciaInv("100");
      return;
    }
    const numValue = parseFloat(value);
    if (isNaN(numValue)) return;

    if (numValue >= 100) {
      setGananciaAdm("100");
      setGananciaInv("0");
    } else if (numValue <= 0) {
      setGananciaAdm("0");
      setGananciaInv("100");
    } else {
      setGananciaAdm(value);
      setGananciaInv(String(roundTenth(100 - numValue)));
    }
  };

  const handleSubmit = () => {
    setError(null);
    const inversionista = existingInversionistas.find(
      (i) => i.id === selectedId
    );
    if (!inversionista) {
      setError("Selecciona un inversionista.");
      return;
    }
    if (excludeIds.includes(inversionista.id)) {
      setError("Este inversionista ya fue agregado al préstamo.");
      return;
    }
    const montoNum = parseFloat(monto);
    if (isNaN(montoNum) || montoNum <= 0) {
      setError("El monto invertido debe ser mayor a 0.");
      return;
    }
    const availableBalance =
      parseFloat(
        inversionista.saldo_disponible ?? inversionista.saldo ?? "0"
      ) || 0;
    if (montoNum > availableBalance + 0.001) {
      setError(
        `Saldo insuficiente para ${inversionista.nombre_completo}: disponible ${formatCurrency(availableBalance)}.`
      );
      return;
    }
    const invPct = parseFloat(gananciaInv);
    const admPct = parseFloat(gananciaAdm);
    if (isNaN(invPct) || isNaN(admPct) || Math.abs(invPct + admPct - 100) > 0.1) {
      setError("La distribución de ganancias debe sumar 100%.");
      return;
    }

    onSave({
      id_inversionista: inversionista.id,
      inversionista,
      monto_invertido: montoNum.toFixed(2),
      ganancia_inversionista: String(roundTenth(invPct) / 100),
      ganancia_administrador: String(roundTenth(admPct) / 100),
    });
  };

  const totalPercentage =
    (parseFloat(gananciaInv) || 0) + (parseFloat(gananciaAdm) || 0);

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-white border border-gray-200/80 p-6 lg:p-8 rounded-2xl shadow-xl max-w-2xl w-full relative max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-gray-200 pb-4 mb-6">
          <h3 className="text-2xl font-bold text-gray-900">
            Agregar Inversionista
          </h3>
          <button
            type="button"
            onClick={onCancel}
            className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-lg transition-colors cursor-pointer"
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

        {(error || isError) && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm mb-4">
            {error || "Error al cargar la lista de inversionistas."}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
          className="space-y-6"
        >
          {/* Tarjeta 1: Selección de Inversionista */}
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <h4 className="text-base font-semibold text-gray-800 border-b border-gray-100 pb-2">
              Inversionista
            </h4>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Seleccionar Inversionista
              </label>
              <div className="flex gap-2">
                <select
                  onChange={(e) =>
                    setSelectedId(e.target.value ? Number(e.target.value) : null)
                  }
                  value={selectedId ?? ""}
                  required
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                >
                  <option value="">Selecciona un inversionista</option>
                  {availableInversionistas.map((inv) => {
                    const disp =
                      parseFloat(inv.saldo_disponible ?? inv.saldo ?? "0") || 0;
                    return (
                      <option key={inv.id} value={inv.id}>
                        {inv.nombre_completo} — Disp: {formatCurrency(disp)}
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  onClick={() => setShowInversionistaModal(true)}
                  className="p-2.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg border border-blue-100 hover:border-blue-200 transition-colors cursor-pointer"
                  title="Crear inversionista nuevo"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 4v16m8-8H4"
                    />
                  </svg>
                </button>
              </div>
              {selectedInversionista && (
                <div className="mt-2.5 flex items-center justify-between bg-slate-50 border border-gray-200/80 rounded-lg px-3 py-2 text-xs">
                  <span className="text-gray-600">Saldo disponible:</span>
                  <span
                    className={`font-bold ${
                      saldoDisponible > 0 ? "text-green-700" : "text-red-600"
                    }`}
                  >
                    {formatCurrency(saldoDisponible)}
                  </span>
                </div>
              )}
              {selectedInversionista && saldoDisponible <= 0 && (
                <p className="text-xs text-red-600 mt-1.5">
                  Este inversionista no tiene saldo disponible. Registra un
                  depósito en su perfil antes de invertir.
                </p>
              )}
            </div>
          </div>

          {/* Tarjeta 2: Aportación y Ganancias */}
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <h4 className="text-base font-semibold text-gray-800 border-b border-gray-100 pb-2">
              Aportación y Distribución de Ganancias
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Monto Invertido
                </label>
                <div className="relative rounded-lg shadow-sm">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                    <span className="text-gray-400 text-sm">$</span>
                  </div>
                  <input
                    type="number"
                    min="0.01"
                    max={selectedInversionista ? saldoDisponible.toFixed(2) : undefined}
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={monto}
                    onChange={(e) => setMonto(e.target.value)}
                    className={`w-full border rounded-lg pl-7 pr-3 py-2 text-black bg-white focus:outline-none focus:ring-2 transition-all text-sm ${
                      exceedsSaldo
                        ? "border-red-400 focus:ring-red-500/20 focus:border-red-500"
                        : "border-gray-300 focus:ring-blue-500/20 focus:border-blue-500"
                    }`}
                  />
                </div>
                {exceedsSaldo && (
                  <p className="text-xs text-red-600 mt-1">
                    Excede el saldo disponible ({formatCurrency(saldoDisponible)}).
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Ganancia Inversionista
                </label>
                <div className="relative rounded-lg shadow-sm">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    required
                    value={gananciaInv}
                    onChange={(e) => handleGananciaInvChange(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 pr-8 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                  />
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                    <span className="text-gray-400 text-sm">%</span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Ganancia Administrador
                </label>
                <div className="relative rounded-lg shadow-sm">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    required
                    value={gananciaAdm}
                    onChange={(e) => handleGananciaAdmChange(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 pr-8 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                  />
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                    <span className="text-gray-400 text-sm">%</span>
                  </div>
                </div>
              </div>
              {selectedInversionista && (
                <div className="mt-2.5 flex items-center justify-between bg-slate-50 border border-gray-200/80 rounded-lg px-3 py-2 text-xs">
                  <span className="text-gray-600">Saldo disponible:</span>
                  <span
                    className={`font-bold ${
                      saldoDisponible > 0 ? "text-green-700" : "text-red-600"
                    }`}
                  >
                    {formatCurrency(saldoDisponible)}
                  </span>
                </div>
              )}
              {selectedInversionista && saldoDisponible <= 0 && (
                <p className="text-xs text-red-600 mt-1.5">
                  Este inversionista no tiene saldo disponible. Registra un
                  depósito en su perfil antes de invertir.
                </p>
              )}
            </div>

            {/* Display total percentage */}
            <div className="flex items-center justify-between bg-gray-50 border border-gray-200/80 rounded-lg px-4 py-2.5 text-sm">
              <span className="text-gray-600 font-medium">
                Distribución Total
              </span>
              <span
                className={`font-semibold px-2.5 py-0.5 rounded-full text-xs border ${
                  Math.abs(totalPercentage - 100) < 0.01
                    ? "bg-green-50 text-green-700 border-green-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                {Number.isInteger(totalPercentage)
                  ? totalPercentage
                  : totalPercentage.toFixed(1)}
                %
              </span>
            </div>
          </div>

          {/* Acciones principales */}
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={onCancel}
              className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-semibold transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!selectedId || exceedsSaldo || saldoDisponible <= 0}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-md shadow-blue-500/10 hover:shadow-lg hover:shadow-blue-500/20 active:scale-98 disabled:bg-gray-300 disabled:shadow-none disabled:cursor-not-allowed cursor-pointer"
            >
              Guardar
            </button>
          </div>
        </form>

        {showInversionistaModal && (
          <EntityModal
            visible={showInversionistaModal}
            onClose={() => setShowInversionistaModal(false)}
            onSave={handleInversionistaSave}
            FormComponent={InversionistaForm}
          />
        )}
      </div>
    </div>
  );
}