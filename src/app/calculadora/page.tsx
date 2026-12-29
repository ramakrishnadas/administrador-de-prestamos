"use client";

import { useState } from "react";
import { format } from "date-fns";
import DataTable from "react-data-table-component";
import { Frequency, PaymentDayRule, PaymentScheduleRow } from "../lib/defintions";
import { formatCurrency, generateAmortizationSchedule, parseDiasPago } from "../lib/helpers";
import PaymentDaysSelector from "../components/PaymentDaysSelector";
import MobileCardList from "../components/MobileCardList";
import {
  dataTableCustomStyles,
  DEFAULT_ROWS_PER_PAGE,
  PAGINATION_ROWS_OPTIONS,
  paginationComponentOptions,
} from "../lib/tableStyles";

type CalculatorSummary = {
  totalToPay: number;
  paymentPerPeriod: number;
  totalInterest: number;
  frequency: Frequency;
  installments: number;
};

export default function LoanCalculator() {
  const [amount, setAmount] = useState<string>("");
  const [annualInterestRate, setAnnualInterestRate] = useState<string>("");
  const [frequency, setFrequency] = useState<Frequency>("mensual");
  const [fechaInicio, setFechaInicio] = useState<string>(
    format(new Date(), "yyyy-MM-dd")
  );
  const [paymentDayRule, setPaymentDayRule] = useState<PaymentDayRule>({
    type: "mensual",
  });
  const [term, setTerm] = useState<string>("");
  const [summary, setSummary] = useState<CalculatorSummary | null>(null);
  const [paymentSchedule, setPaymentSchedule] = useState<PaymentScheduleRow[]>(
    []
  );
  const [error, setError] = useState<string | null>(null);

  const calculate = () => {
    setError(null);
    const numericAmount = parseFloat(amount);
    const numericRate = parseFloat(annualInterestRate);
    const numericTerm = parseInt(term, 10);

    if (isNaN(numericAmount) || numericAmount <= 0) {
      setError("El monto del préstamo debe ser mayor a 0.");
      return;
    }
    if (isNaN(numericRate) || numericRate < 0) {
      setError("La tasa de interés anual debe ser 0 o mayor.");
      return;
    }
    if (isNaN(numericTerm) || numericTerm < 1) {
      setError("El plazo debe ser al menos 1 cuota.");
      return;
    }

    const [year, month, day] = fechaInicio.split("-").map(Number);
    const startDate = new Date(year, month - 1, day, 12, 0, 0);
    if (isNaN(startDate.getTime())) {
      setError("Ingresa una fecha de inicio válida.");
      return;
    }

    const schedule = generateAmortizationSchedule(
      numericAmount,
      numericRate,
      numericTerm,
      frequency,
      startDate,
      paymentDayRule
    );

    if (schedule.length === 0) {
      setError("No se pudo generar el desglose con los valores ingresados.");
      return;
    }

    const totalToPay = schedule.reduce(
      (acc, row) => acc + parseFloat(row.monto_cuota),
      0
    );
    const totalInterest = schedule.reduce(
      (acc, row) => acc + parseFloat(row.pago_interes),
      0
    );
    const paymentPerPeriod = parseFloat(schedule[0].monto_cuota);

    setSummary({
      totalToPay,
      paymentPerPeriod,
      totalInterest,
      frequency,
      installments: schedule.length,
    });
    setPaymentSchedule(schedule);
  };

  const handleReset = () => {
    setAmount("");
    setAnnualInterestRate("");
    setFrequency("mensual");
    setFechaInicio(format(new Date(), "yyyy-MM-dd"));
    setPaymentDayRule({ type: "mensual" });
    setTerm("");
    setSummary(null);
    setPaymentSchedule([]);
    setError(null);
  };

  const handleFrequencyChange = (nextFreq: Frequency) => {
    setFrequency(nextFreq);
    const parts = fechaInicio.split("-").map(Number);
    const startLocal =
      parts.length === 3
        ? new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0)
        : new Date();
    setPaymentDayRule(parseDiasPago(nextFreq, null, startLocal));
  };

  const columns = [
    {
      name: "Pago No.",
      selector: (row: PaymentScheduleRow) => row.numero_cuota,
      sortable: true,
      minWidth: "110px",
      width: "110px",
    },
    {
      name: "Saldo Capital",
      selector: (row: PaymentScheduleRow) => row.saldo_capital_inicial,
      sortable: true,
      minWidth: "145px",
      format: (row: PaymentScheduleRow) =>
        formatCurrency(parseFloat(row.saldo_capital_inicial)),
      sortFunction: (a: PaymentScheduleRow, b: PaymentScheduleRow) =>
        parseFloat(a.saldo_capital_inicial) -
        parseFloat(b.saldo_capital_inicial),
    },
    {
      name: "Pago Capital",
      selector: (row: PaymentScheduleRow) => row.pago_capital,
      sortable: true,
      minWidth: "140px",
      format: (row: PaymentScheduleRow) =>
        formatCurrency(parseFloat(row.pago_capital)),
      sortFunction: (a: PaymentScheduleRow, b: PaymentScheduleRow) =>
        parseFloat(a.pago_capital) - parseFloat(b.pago_capital),
    },
    {
      name: "Pago Intereses",
      selector: (row: PaymentScheduleRow) => row.pago_interes,
      sortable: true,
      minWidth: "150px",
      format: (row: PaymentScheduleRow) =>
        formatCurrency(parseFloat(row.pago_interes)),
      sortFunction: (a: PaymentScheduleRow, b: PaymentScheduleRow) =>
        parseFloat(a.pago_interes) - parseFloat(b.pago_interes),
    },
    {
      name: "Monto de Pago",
      selector: (row: PaymentScheduleRow) => row.monto_cuota,
      sortable: true,
      minWidth: "155px",
      format: (row: PaymentScheduleRow) =>
        formatCurrency(parseFloat(row.monto_cuota)),
      sortFunction: (a: PaymentScheduleRow, b: PaymentScheduleRow) =>
        parseFloat(a.monto_cuota) - parseFloat(b.monto_cuota),
    },
    {
      name: "Saldo Capital Restante",
      selector: (row: PaymentScheduleRow) => row.saldo_capital_final,
      sortable: true,
      minWidth: "200px",
      format: (row: PaymentScheduleRow) =>
        formatCurrency(parseFloat(row.saldo_capital_final)),
      sortFunction: (a: PaymentScheduleRow, b: PaymentScheduleRow) =>
        parseFloat(a.saldo_capital_final) - parseFloat(b.saldo_capital_final),
    },
    {
      name: "Fecha",
      selector: (row: PaymentScheduleRow) => {
        const [year, month, day] = row.fecha_limite.split("-");
        return `${day}/${month}/${year}`;
      },
      minWidth: "120px",
      width: "120px",
    },
  ];

  const hasInputs = Boolean(amount || annualInterestRate || term || summary);

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <h1 className="text-2xl font-bold text-gray-900">
          Calculadora de Préstamo
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Tarjeta 1: Parámetros del Préstamo */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            calculate();
          }}
          className="lg:col-span-5 bg-white shadow-sm border border-gray-200/80 rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-lg font-semibold text-gray-800 border-b border-gray-100 pb-2.5">
            Parámetros del Préstamo
          </h2>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Monto del préstamo
            </label>
            <div className="relative rounded-lg shadow-sm">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <span className="text-gray-400 text-sm">$</span>
              </div>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full border border-gray-300 rounded-lg pl-7 pr-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tasa de interés anual (%)
            </label>
            <div className="relative rounded-lg shadow-sm">
              <input
                type="number"
                step={0.01}
                min="0"
                required
                placeholder="0.00"
                value={annualInterestRate}
                onChange={(e) => setAnnualInterestRate(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 pr-8 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
              />
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                <span className="text-gray-400 text-sm">%</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Periodicidad
              </label>
              <select
                value={frequency}
                onChange={(e) =>
                  handleFrequencyChange(e.target.value as Frequency)
                }
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
              >
                <option value="semanal">Semanal</option>
                <option value="quincenal">Quincenal</option>
                <option value="mensual">Mensual</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Plazo (
                {frequency === "semanal"
                  ? "semanas"
                  : frequency === "quincenal"
                  ? "quincenas"
                  : "meses"}
                )
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                placeholder="12"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Fecha de inicio
            </label>
            <input
              type="date"
              required
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
            />
          </div>

          <PaymentDaysSelector
            frequency={frequency}
            fechaInicio={fechaInicio}
            rule={paymentDayRule}
            onChange={setPaymentDayRule}
          />

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-4 border-t border-gray-200">
            {hasInputs && (
              <button
                type="button"
                onClick={handleReset}
                className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-semibold transition-colors cursor-pointer"
              >
                Limpiar
              </button>
            )}
            <button
              type="submit"
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-md shadow-blue-500/10 hover:shadow-lg hover:shadow-blue-500/20 active:scale-98 cursor-pointer"
            >
              Calcular
            </button>
          </div>
        </form>

        {/* Tarjeta 2: Resumen del Resultado */}
        <div className="lg:col-span-7 bg-white shadow-sm border border-gray-200/80 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-800 border-b border-gray-100 pb-2.5">
            Resumen del Cálculo
          </h2>

          {!summary ? (
            <div className="flex flex-col items-center justify-center text-center py-12 px-6 border border-dashed border-gray-200 rounded-xl bg-gray-50/50">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 mb-3">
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
                    strokeWidth={1.75}
                    d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <p className="text-sm font-medium text-gray-700">
                Aún no hay una simulación calculada
              </p>
              <p className="text-xs text-gray-400 mt-1 max-w-sm">
                Ingresa el monto, la tasa anual, la periodicidad y el plazo para
                generar el resumen y el desglose de pagos.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-blue-600">
                  Pago {summary.frequency}
                </p>
                <p className="text-2xl font-bold text-blue-700 mt-1">
                  {formatCurrency(summary.paymentPerPeriod)}
                </p>
              </div>

              <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Total a pagar
                </p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {formatCurrency(summary.totalToPay)}
                </p>
              </div>

              <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Intereses totales
                </p>
                <p className="text-xl font-bold text-gray-900 mt-1">
                  {formatCurrency(summary.totalInterest)}
                </p>
              </div>

              <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Número de cuotas
                </p>
                <p className="text-xl font-bold text-gray-900 mt-1">
                  {summary.installments}{" "}
                  <span className="text-sm font-medium text-gray-500">
                    ({summary.frequency})
                  </span>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Desglose de Pagos */}
      {paymentSchedule.length > 0 && (
        <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-gray-900">
              Desglose de Pagos
            </h2>
            <span className="text-sm text-gray-500">
              {paymentSchedule.length}{" "}
              {paymentSchedule.length === 1 ? "cuota" : "cuotas"}
            </span>
          </div>

          <div className="hidden md:block">
            <DataTable
              columns={columns}
              data={paymentSchedule}
              pagination
              paginationPerPage={DEFAULT_ROWS_PER_PAGE}
              paginationRowsPerPageOptions={PAGINATION_ROWS_OPTIONS}
              paginationComponentOptions={paginationComponentOptions}
              customStyles={dataTableCustomStyles}
              persistTableHead
              highlightOnHover
              striped
            />
          </div>

          <MobileCardList
            items={paymentSchedule}
            getKey={(row) => row.numero_cuota}
            resetKey={paymentSchedule.length}
            emptyMessage="No hay cuotas calculadas."
            renderCard={(row) => {
              const [year, month, day] = row.fecha_limite.split("-");
              return (
                <div className="bg-white border border-gray-200/80 rounded-2xl p-4 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-gray-900">
                      Cuota #{row.numero_cuota}
                    </span>
                    <span className="text-sm font-bold text-blue-700">
                      {formatCurrency(row.monto_cuota)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                    <div>
                      <span className="text-gray-400 block">Pago Capital</span>
                      <span className="font-semibold text-gray-800">
                        {formatCurrency(row.pago_capital)}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-400 block">Pago Intereses</span>
                      <span className="font-semibold text-gray-800">
                        {formatCurrency(row.pago_interes)}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-400 block">Fecha</span>
                      <span className="font-medium text-gray-700">
                        {day}/{month}/{year}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-400 block">Saldo Restante</span>
                      <span className="font-semibold text-gray-800">
                        {formatCurrency(row.saldo_capital_final)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            }}
          />
        </div>
      )}
    </div>
  );
}
