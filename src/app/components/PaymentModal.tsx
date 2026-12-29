import { useEffect, useState } from "react";
import { CronogramaPagos, Pago } from "../lib/defintions";
import { format } from 'date-fns';

type PaymentModalProps = {
  isOpen: boolean;
  onClose: () => void;
  rowData: CronogramaPagos | null;
  loanType: string; // "Financiamiento" o "Réditos"
  onSave?: (pago: Pago) => void;
};

export default function PaymentModal({ isOpen, onClose, rowData, loanType, onSave }: PaymentModalProps) {
  const [formData, setFormData] = useState({
    id_prestamo: "",
    numero_cuota: 0,
    metodo_de_pago: "efectivo",
    monto_total: "0",
    fecha: format(new Date(), 'yyyy-MM-dd'),
    monto_capital: "0",
    monto_interes: "0",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && rowData) {
      setFormData({
        id_prestamo: String(rowData.id_prestamo),
        numero_cuota: rowData.numero_cuota,
        metodo_de_pago: "efectivo",
        monto_total: rowData.monto_cuota,
        fecha: format(new Date(), 'yyyy-MM-dd'),
        monto_capital: rowData.pago_capital,
        monto_interes: rowData.pago_interes,
      });
      setError(null);
    }
  }, [isOpen, rowData]); // ← Se ejecuta cuando isOpen o rowData cambian

  // Calcular diferencia para Réditos
  const calculateReditosFields = (montoTotal: string) => {
    const total = parseFloat(montoTotal);
    const interes = parseFloat(formData.monto_interes) || 0;
    const capitalCents = isNaN(total)
      ? 0
      : Math.max(0, Math.round((total - interes) * 100));

    return {
      monto_capital: (capitalCents / 100).toFixed(2),
      monto_interes: interes.toFixed(2),
    };
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;

    if (loanType.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") === "reditos" && name === "monto_total") {
      const newFields = calculateReditosFields(value);
      setFormData(prev => ({
        ...prev,
        ...newFields,
        monto_total: value,
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const isReditosLoan =
      loanType.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") ===
      "reditos";
    const montoTotal = parseFloat(formData.monto_total);
    const montoInteresNum = parseFloat(formData.monto_interes) || 0;
    const saldoInicial = parseFloat(rowData?.saldo_capital_inicial ?? "0") || 0;
    const maxReditosTotal = parseFloat((saldoInicial + montoInteresNum).toFixed(2));

    if (isNaN(montoTotal) || montoTotal <= 0) {
      setError("Ingresa un monto total válido.");
      setLoading(false);
      return;
    }

    // Validación para Réditos
    if (isReditosLoan) {
      if (montoTotal < montoInteresNum) {
        setError(`El monto total debe ser al menos $${montoInteresNum.toFixed(2)}`);
        setLoading(false);
        return;
      }
      if (saldoInicial > 0 && montoTotal > maxReditosTotal + 0.01) {
        setError(
          `El monto total no puede superar el saldo pendiente más interés ($${maxReditosTotal.toFixed(2)})`
        );
        setLoading(false);
        return;
      }
    }

    const normalizedTotal = montoTotal.toFixed(2);
    const normalizedCapital = isReditosLoan
      ? Math.max(0, Math.round((montoTotal - montoInteresNum) * 100) / 100).toFixed(2)
      : (parseFloat(formData.monto_capital) || 0).toFixed(2);

    try {
      const response = await fetch(`/api/registrar-pago/${rowData?.id_prestamo}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          monto_total: normalizedTotal,
          monto_capital: normalizedCapital,
          monto_interes: montoInteresNum.toFixed(2),
        }),
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || 'Error al registrar pago');
      }

      if (onSave) onSave((result.payment ?? result) as Pago);
      onClose();

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !rowData) return null;

  const isReditos =
    loanType.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") ===
    "reditos";
  const montoInteres = parseFloat(formData.monto_interes) || 0;
  const maxReditosTotal =
    (parseFloat(rowData.saldo_capital_inicial) || 0) + montoInteres;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-xl w-full max-w-lg relative max-h-[90vh] overflow-y-auto p-6 lg:p-8">
        <div className="flex items-start justify-between border-b border-gray-200 pb-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              Registrar Pago - Cuota #{rowData.numero_cuota}
            </h2>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100 mt-2">
              Tipo: {loanType}
            </span>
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

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Tarjeta 1: Resumen de Cuota */}
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <h3 className="text-base font-semibold text-gray-800 border-b border-gray-100 pb-2">
              Resumen de Cuota
            </h3>

            {/* Campos pre-llenados automáticamente */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Número de Cuota
                </label>
                <input
                  type="number"
                  name="numero_cuota"
                  value={formData.numero_cuota}
                  readOnly
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-gray-500 bg-gray-50 cursor-not-allowed text-sm focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Monto Total {isReditos && "*"}
                </label>
                <div className="relative rounded-lg shadow-sm">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                    <span className="text-gray-400 text-sm">$</span>
                  </div>
                  <input
                    type="number"
                    name="monto_total"
                    value={formData.monto_total}
                    onChange={handleChange}
                    readOnly={!isReditos}
                    required
                    min={isReditos ? montoInteres : undefined}
                    max={isReditos && maxReditosTotal > 0 ? maxReditosTotal.toFixed(2) : undefined}
                    step="0.01"
                    className={`w-full border rounded-lg pl-7 py-2 text-sm focus:outline-none transition-all ${
                      !isReditos
                        ? "border-gray-200 pr-10 text-gray-500 bg-gray-50 cursor-not-allowed"
                        : "border-gray-300 pr-3 text-black bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    }`}
                  />
                  {!isReditos && (
                    <div
                      className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3"
                      title="Monto fijo de la cuota"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-4 w-4 text-gray-400"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                        />
                      </svg>
                    </div>
                  )}
                </div>
                {isReditos && (
                  <p className="text-xs text-gray-400 mt-1">
                    Mín: ${montoInteres.toFixed(2)} · Máx: ${maxReditosTotal.toFixed(2)}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Capital
                </label>
                <div className="relative rounded-lg shadow-sm">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                    <span className="text-gray-400 text-sm">$</span>
                  </div>
                  <input
                    type="number"
                    name="monto_capital"
                    value={formData.monto_capital}
                    readOnly
                    className="w-full border border-gray-200 rounded-lg pl-7 pr-3 py-2 text-gray-500 bg-gray-50 cursor-not-allowed text-sm focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Interés
                </label>
                <div className="relative rounded-lg shadow-sm">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                    <span className="text-gray-400 text-sm">$</span>
                  </div>
                  <input
                    type="number"
                    name="monto_interes"
                    value={formData.monto_interes}
                    readOnly
                    className="w-full border border-gray-200 rounded-lg pl-7 pr-3 py-2 text-gray-500 bg-gray-50 cursor-not-allowed text-sm focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {isReditos && (
              <div className="bg-blue-50 border border-blue-200 text-blue-800 px-4 py-3 rounded-lg text-xs flex items-start gap-2.5">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4 text-blue-600 shrink-0 mt-0.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <p>
                  Para Réditos: el pago mínimo es el interés ($
                  {montoInteres.toFixed(2)}). Si pagas más, el excedente se
                  aplicará al capital.
                </p>
              </div>
            )}
          </div>

          {/* Tarjeta 2: Detalles del Pago */}
          <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <h3 className="text-base font-semibold text-gray-800 border-b border-gray-100 pb-2">
              Detalles del Pago
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Método de Pago
                </label>
                <select
                  name="metodo_de_pago"
                  value={formData.metodo_de_pago}
                  onChange={handleChange}
                  required
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                >
                  <option value="efectivo">Efectivo</option>
                  <option value="transferencia">Transferencia</option>
                  <option value="tarjeta">Tarjeta</option>
                  <option value="cheque">Cheque</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Fecha de Pago
                </label>
                <input
                  type="date"
                  name="fecha"
                  value={formData.fecha}
                  onChange={handleChange}
                  required
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                />
              </div>
            </div>
          </div>

          {/* Acciones principales */}
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              disabled={loading}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-md shadow-blue-500/10 hover:shadow-lg hover:shadow-blue-500/20 active:scale-98 disabled:bg-gray-300 disabled:shadow-none disabled:cursor-not-allowed cursor-pointer"
              disabled={loading}
            >
              {loading ? "Registrando..." : "Registrar Pago"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}