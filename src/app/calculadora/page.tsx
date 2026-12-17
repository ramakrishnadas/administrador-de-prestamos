"use client"

import { useState } from "react";
import DataTable from "react-data-table-component";
import { Frequency, PaymentScheduleRow, Result } from "../lib/defintions";
import { generateAmortizationSchedule } from "../lib/helpers";
import {
  dataTableCustomStyles,
  DEFAULT_ROWS_PER_PAGE,
  PAGINATION_ROWS_OPTIONS,
  paginationComponentOptions,
} from "../lib/tableStyles";

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);

export default function LoanCalculator() {
  const [amount, setAmount] = useState<string>("");
  const [annualInterestRate, setAnnualInterestRate] = useState<string>("");
  const [frequency, setFrequency] = useState<Frequency>("mensual");
  const [term, setTerm] = useState<string>("");
  const [result, setResult] = useState<Result | null>(null);
  const [paymentSchedule, setPaymentSchedule] = useState<PaymentScheduleRow[]>([]);

  const calculate = () => {
    const numericAmount = parseFloat(amount);
    const numericRate = parseFloat(annualInterestRate);
    const numericTerm = parseFloat(term);

    if (isNaN(numericAmount) || isNaN(numericRate) || isNaN(numericTerm)) return;

    const periodsPerYear: Record<Frequency, number> = {
      semanal: 52,
      quincenal: 24,
      mensual: 12,
    };

    const periods = periodsPerYear[frequency];
    const periodicRate = (numericRate / 100) / periods;

    // Compound amortization payment formula
    const paymentPerPeriod =
      numericAmount *
      (periodicRate * Math.pow(1 + periodicRate, numericTerm)) /
      (Math.pow(1 + periodicRate, numericTerm) - 1);

    const totalToPay = paymentPerPeriod * numericTerm;

    setResult({
      totalToPay: totalToPay.toFixed(2),
      paymentPerPeriod: paymentPerPeriod.toFixed(2),
    });

    const startDate = new Date();

    const schedule = generateAmortizationSchedule(
      numericAmount,
      numericRate,
      numericTerm,
      frequency,
      startDate
    );
    setPaymentSchedule(schedule);
  };

  const handleReset = () => {
    setAmount("");
    setAnnualInterestRate("");
    setFrequency("mensual");
    setTerm("");
    setResult(null);
    setPaymentSchedule([]);
  };

  const totalInterest = result
    ? Math.max(0, parseFloat(result.totalToPay) - (parseFloat(amount) || 0))
    : 0;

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
        parseFloat(a.saldo_capital_inicial) - parseFloat(b.saldo_capital_inicial),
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

  const hasInputs = Boolean(amount || annualInterestRate || term || result);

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
                min="0"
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
                onChange={(e) => setFrequency(e.target.value as Frequency)}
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

          {!result ? (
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
                  Pago {frequency}
                </p>
                <p className="text-2xl font-bold text-blue-700 mt-1">
                  {formatCurrency(parseFloat(result.paymentPerPeriod))}
                </p>
              </div>

              <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Total a pagar
                </p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {formatCurrency(parseFloat(result.totalToPay))}
                </p>
              </div>

              <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Intereses totales
                </p>
                <p className="text-xl font-bold text-gray-900 mt-1">
                  {formatCurrency(totalInterest)}
                </p>
              </div>

              <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                  Número de cuotas
                </p>
                <p className="text-xl font-bold text-gray-900 mt-1">
                  {paymentSchedule.length}{" "}
                  <span className="text-sm font-medium text-gray-500">
                    ({frequency})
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
      )}
    </div>
  );
}
