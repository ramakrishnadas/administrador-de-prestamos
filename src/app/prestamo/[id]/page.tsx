"use client";

import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  fetchPrestamoDetail,
  toTitleCaseWord,
  getDaysBetweenDateStrings,
  formatDateString,
  formatCurrency,
  formatComisionIntermediario,
  formatDiasPago,
} from "@/app/lib/helpers";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import DataTable from "react-data-table-component";
import { CronogramaPagos, Pago } from "@/app/lib/defintions";
import PaymentModal from "@/app/components/PaymentModal";
import MobileCardList from "@/app/components/MobileCardList";
import {
  dataTableCustomStyles,
  DEFAULT_ROWS_PER_PAGE,
  PAGINATION_ROWS_OPTIONS,
  paginationComponentOptions,
} from "@/app/lib/tableStyles";

export default function PrestamoViewPage() {
  const { id } = useParams();
  const prestamoId = typeof id === "string" ? id : Array.isArray(id) ? id[0] : "";
  const router = useRouter();
  const queryClient = useQueryClient();

  const [showModal, setShowModal] = useState(false);
  const [deletingLoan, setDeletingLoan] = useState(false);
  const [deleteLoanError, setDeleteLoanError] = useState<string | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState<
    [boolean, CronogramaPagos | null]
  >([false, null]);
  const [showDeletePaymentModal, setShowDeletePaymentModal] = useState<
    [boolean, CronogramaPagos | null]
  >([false, null]);
  const [success, setSuccess] = useState<string | null>(null);
  const [actionStatus, setActionStatus] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const {
    data: detail,
    isLoading: isLoadingPrestamo,
    isError: isErrorPrestamo,
    refetch: refetchPrestamo,
  } = useQuery({
    queryKey: ["prestamo-detail", prestamoId],
    queryFn: () => fetchPrestamoDetail(prestamoId),
    enabled: !!prestamoId,
  });

  const prestamo = detail?.prestamo ?? null;
  const cliente = detail?.cliente ?? null;
  const aval = detail?.aval ?? null;
  const intermediario = detail?.intermediario ?? null;
  const prestamoInversionistas = detail?.inversionistas ?? [];
  const cronogramaPagos = detail?.cronograma ?? [];
  const pagos = useMemo(() => detail?.pagos ?? [], [detail?.pagos]);
  const liquidacionesPrestamo = detail?.liquidaciones ?? [];
  const tipoPrestamo = detail?.tipo_prestamo_nombre ?? "";

  const pagosById = useMemo(() => {
    const map = new Map<number, Pago>();
    for (const p of pagos) {
      map.set(p.id, p);
    }
    return map;
  }, [pagos]);

  const nombresInversionistas = prestamoInversionistas
    .map((pi) => pi.nombre_completo || `ID: ${pi.id_inversionista}`)
    .filter(Boolean)
    .join(", ");

  async function deletePrestamo() {
    if (!prestamoId) return;
    setDeletingLoan(true);
    setDeleteLoanError(null);

    try {
      const res = await fetch(`/api/eliminar-prestamo/${prestamoId}`, {
        method: "DELETE",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Error al eliminar préstamo");

      await queryClient.invalidateQueries({ queryKey: ["prestamo"] });
      await queryClient.invalidateQueries({ queryKey: ["pago"] });
      await queryClient.invalidateQueries({ queryKey: ["inversionista"] });
      await queryClient.invalidateQueries({ queryKey: ["pago-beneficiario"] });

      setSuccess("Préstamo eliminado exitosamente.");
      setTimeout(() => router.push("/prestamo"), 1200);
    } catch (error) {
      setDeleteLoanError(
        error instanceof Error ? error.message : "Error al eliminar préstamo"
      );
    } finally {
      setDeletingLoan(false);
    }
  }

  async function deletePago(idPago: number) {
    try {
      const res = await fetch(`/api/pago/${idPago}`, { method: "DELETE" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "Error al eliminar pago");
      }

      await queryClient.invalidateQueries({ queryKey: ["prestamo"] });
      await queryClient.invalidateQueries({
        queryKey: ["prestamo-detail", prestamoId],
      });
      await queryClient.invalidateQueries({ queryKey: ["prestamo", prestamoId] });
      await queryClient.invalidateQueries({ queryKey: ["pago"] });
      await queryClient.invalidateQueries({ queryKey: ["inversionista"] });
      await queryClient.invalidateQueries({ queryKey: ["pago-beneficiario"] });

      setActionStatus({
        type: "success",
        message:
          "Pago eliminado y balance del préstamo restaurado exitosamente.",
      });
      setTimeout(() => setActionStatus(null), 3000);
    } catch (error) {
      setActionStatus({
        type: "error",
        message:
          error instanceof Error ? error.message : "Error al eliminar el pago",
      });
      setTimeout(() => setActionStatus(null), 3000);
    }
  }

  if (isLoadingPrestamo) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-2">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-600 text-sm font-medium mt-2">
            Cargando detalles...
          </p>
        </div>
      </div>
    );
  }

  if (isErrorPrestamo) {
    return (
      <div className="max-w-md mx-auto mt-12 bg-red-50 border border-red-200 rounded-2xl p-6 text-center space-y-3">
        <p className="text-sm font-medium text-red-700">
          Error al cargar los datos del préstamo.
        </p>
        <button
          type="button"
          onClick={() => refetchPrestamo()}
          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition-colors cursor-pointer"
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (!prestamo) {
    return (
      <div className="text-center mt-12 max-w-md mx-auto bg-white p-8 rounded-2xl shadow-sm border border-gray-200/80">
        <h1 className="text-3xl font-extrabold text-red-600">404</h1>
        <h2 className="text-xl font-bold text-gray-900 mt-2">
          Préstamo no encontrado
        </h2>
        <p className="text-sm text-gray-500 mt-2">
          El préstamo que estás buscando no existe o fue eliminado.
        </p>
        <button
          type="button"
          className="mt-6 w-full bg-blue-600 text-white px-4 py-2.5 rounded-lg hover:bg-blue-700 text-sm font-semibold shadow-sm transition cursor-pointer"
          onClick={() => router.push("/prestamo")}
        >
          Volver a la lista de préstamos
        </button>
      </div>
    );
  }

  const montoNum = parseFloat(prestamo.monto) || 0;
  const saldoNum = parseFloat(prestamo.saldo) || 0;
  const pagadoNum = Math.max(0, montoNum - saldoNum);
  const progressPercentage =
    montoNum > 0 ? Math.min(100, Math.round((pagadoNum / montoNum) * 100)) : 0;

  const scheduleTableStyles = {
    ...dataTableCustomStyles,
    headCells: {
      style: {
        ...dataTableCustomStyles.headCells?.style,
        paddingLeft: "12px",
        paddingRight: "12px",
      },
    },
    cells: {
      style: {
        ...dataTableCustomStyles.cells?.style,
        paddingLeft: "12px",
        paddingRight: "12px",
      },
    },
  };

  const columns = [
    {
      name: "Pago No.",
      selector: (row: CronogramaPagos) => row.numero_cuota,
      sortable: true,
      minWidth: "95px",
      width: "95px",
    },
    {
      name: "Saldo Capital",
      selector: (row: CronogramaPagos) => row.saldo_capital_inicial,
      sortable: true,
      minWidth: "130px",
      format: (row: CronogramaPagos) => formatCurrency(row.saldo_capital_inicial),
      sortFunction: (a: CronogramaPagos, b: CronogramaPagos) =>
        parseFloat(a.saldo_capital_inicial) -
        parseFloat(b.saldo_capital_inicial),
    },
    {
      name: "Pago Capital",
      selector: (row: CronogramaPagos) => row.pago_capital,
      sortable: true,
      minWidth: "125px",
      format: (row: CronogramaPagos) => formatCurrency(row.pago_capital),
      sortFunction: (a: CronogramaPagos, b: CronogramaPagos) =>
        parseFloat(a.pago_capital) - parseFloat(b.pago_capital),
    },
    {
      name: "Pago Intereses",
      selector: (row: CronogramaPagos) => row.pago_interes,
      sortable: true,
      minWidth: "135px",
      format: (row: CronogramaPagos) => formatCurrency(row.pago_interes),
      sortFunction: (a: CronogramaPagos, b: CronogramaPagos) =>
        parseFloat(a.pago_interes) - parseFloat(b.pago_interes),
    },
    {
      name: "Monto de Pago",
      selector: (row: CronogramaPagos) => row.monto_cuota,
      sortable: true,
      minWidth: "135px",
      format: (row: CronogramaPagos) => formatCurrency(row.monto_cuota),
      sortFunction: (a: CronogramaPagos, b: CronogramaPagos) =>
        parseFloat(a.monto_cuota) - parseFloat(b.monto_cuota),
    },
    {
      name: "Saldo Restante",
      selector: (row: CronogramaPagos) => row.saldo_capital_final,
      sortable: true,
      minWidth: "140px",
      format: (row: CronogramaPagos) => formatCurrency(row.saldo_capital_final),
      sortFunction: (a: CronogramaPagos, b: CronogramaPagos) =>
        parseFloat(a.saldo_capital_final) - parseFloat(b.saldo_capital_final),
    },
    {
      name: "Fecha Límite",
      selector: (row: CronogramaPagos) => formatDateString(row.fecha_limite),
      minWidth: "120px",
    },
    {
      name: "Estado",
      selector: (row: CronogramaPagos) => toTitleCaseWord(row.estado),
      minWidth: "110px",
      cell: (row: CronogramaPagos) => {
        const isPagado = row.estado === "pagado";
        const isCancelado = row.estado === "cancelado";
        return (
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
              isPagado
                ? "bg-green-100 text-green-800"
                : isCancelado
                ? "bg-gray-200 text-gray-800"
                : "bg-blue-100 text-blue-800"
            }`}
          >
            {toTitleCaseWord(row.estado)}
          </span>
        );
      },
    },
    {
      name: "Fecha de Pago",
      minWidth: "125px",
      selector: (row: CronogramaPagos) => {
        const pago = row.id_pago ? pagosById.get(row.id_pago) : undefined;
        return formatDateString(pago?.fecha);
      },
    },
    {
      name: "Acciones",
      minWidth: "145px",
      width: "145px",
      cell: (row: CronogramaPagos) => {
        if (row.estado === "pagado") {
          return (
            <button
              type="button"
              onClick={() => setShowDeletePaymentModal([true, row])}
              className="whitespace-nowrap bg-red-50 hover:bg-red-100 text-red-600 hover:text-red-700 font-semibold py-1.5 px-3 rounded-lg text-xs cursor-pointer border border-red-200 transition shadow-xs"
            >
              Eliminar Pago
            </button>
          );
        }
        if (row.estado === "cancelado") {
          return null;
        }
        return (
          <button
            type="button"
            onClick={() => setShowPaymentModal([true, row])}
            className="whitespace-nowrap bg-blue-600 hover:bg-blue-700 text-white font-semibold py-1.5 px-3 rounded-lg text-xs cursor-pointer transition shadow-xs"
          >
            Registrar Pago
          </button>
        );
      },
    },
  ];

  const getPaymentDelayDays = (row: CronogramaPagos): number | null => {
    const pago = row.id_pago ? pagosById.get(row.id_pago) : undefined;
    if (!pago?.fecha) return null;
    const fechaLimite = formatDateString(row.fecha_limite);
    const fechaPago = formatDateString(pago.fecha);
    return getDaysBetweenDateStrings(fechaLimite, fechaPago);
  };

  const conditionalRowStyles = [
    {
      when: (row: CronogramaPagos) => getPaymentDelayDays(row) === null,
      style: {
        backgroundColor: "inherit",
      },
    },
    {
      when: (row: CronogramaPagos) => {
        const diff = getPaymentDelayDays(row);
        return diff !== null && diff > 5;
      },
      style: {
        backgroundColor: "#fc9786",
        color: "#1f2937",
        fontWeight: "500",
      },
    },
    {
      when: (row: CronogramaPagos) => {
        const diff = getPaymentDelayDays(row);
        return diff !== null && diff >= 1 && diff <= 5;
      },
      style: {
        backgroundColor: "#F3F57F",
        color: "#1f2937",
        fontWeight: "500",
      },
    },
    {
      when: (row: CronogramaPagos) => {
        const diff = getPaymentDelayDays(row);
        return diff !== null && diff < 1;
      },
      style: {
        backgroundColor: "#88F78A",
        color: "#1f2937",
        fontWeight: "500",
      },
    },
  ];

  return (
    <>
      {/* Toast Notification Banner */}
      {actionStatus && (
        <div
          className={`fixed top-20 right-6 z-50 p-4 rounded-xl shadow-lg border max-w-sm transition-all duration-300 flex items-center gap-3 ${
            actionStatus.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          <div
            className={`w-2 h-2 rounded-full shrink-0 ${
              actionStatus.type === "success" ? "bg-emerald-500" : "bg-red-500"
            }`}
          />
          <span className="text-sm font-semibold">{actionStatus.message}</span>
        </div>
      )}

      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Card */}
        <div className="bg-white shadow-sm rounded-2xl p-6 border border-gray-200/80 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-blue-50 text-blue-700 border border-blue-100 px-3 py-1.5 rounded-xl font-bold text-xs tracking-wide uppercase">
              Préstamo
            </div>
            <h1 className="text-2xl font-bold text-gray-900">
              #{prestamo.id}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href={`/prestamo/${prestamo.id}/editar`}
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold px-4 py-2 rounded-lg transition text-sm whitespace-nowrap"
            >
              Editar Préstamo
            </Link>
            <button
              type="button"
              className="bg-red-50 hover:bg-red-100 text-red-600 hover:text-red-700 border border-red-200 font-semibold px-4 py-2 rounded-lg transition cursor-pointer whitespace-nowrap text-sm"
              onClick={() => {
                setDeleteLoanError(null);
                setShowModal(true);
              }}
            >
              Eliminar Préstamo
            </button>
          </div>
        </div>

        {/* Metric Dashboard Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Monto Original */}
          <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-sm flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
                Monto Original
              </span>
              <span className="text-2xl font-bold text-gray-900">
                {formatCurrency(montoNum)}
              </span>
            </div>
            <div className="p-3 bg-emerald-50 rounded-xl">
              <svg
                className="w-6 h-6 text-emerald-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
          </div>

          {/* Saldo Restante with Progress Bar */}
          <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-sm flex flex-col justify-between">
            <div className="flex justify-between items-start mb-2">
              <div>
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
                  Saldo Restante
                </span>
                <span className="text-2xl font-bold text-gray-900">
                  {formatCurrency(saldoNum)}
                </span>
              </div>
              <div className="p-3 bg-amber-50 rounded-xl">
                <svg
                  className="w-6 h-6 text-amber-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
                  />
                </svg>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs font-semibold text-gray-500 mb-1">
                <span>Progreso de Pago</span>
                <span>{progressPercentage}%</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
            </div>
          </div>

          {/* Tasa de Interés */}
          <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-sm flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
                Tasa de Interés
              </span>
              <span className="text-2xl font-bold text-gray-900">
                {parseFloat(
                  (parseFloat(prestamo.tasa_interes) * 100).toFixed(2)
                )}
                %
              </span>
            </div>
            <div className="p-3 bg-blue-50 rounded-xl">
              <svg
                className="w-6 h-6 text-blue-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
                />
              </svg>
            </div>
          </div>

          {/* Tipo de Préstamo */}
          <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-sm flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
                Tipo y Periodicidad
              </span>
              <span className="text-xl font-bold text-gray-900 block">
                {tipoPrestamo === "Reditos" ? "Réditos" : tipoPrestamo || "N/A"}
              </span>
              <span className="text-xs text-gray-500 block mt-0.5 truncate">
                {toTitleCaseWord(prestamo.periodicidad || "")}
                {prestamo.dias_pago
                  ? ` · ${formatDiasPago(prestamo.periodicidad, prestamo.dias_pago)}`
                  : ""}
              </span>
            </div>
            <div className="p-3 bg-sky-50 rounded-xl">
              <svg
                className="w-6 h-6 text-sky-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 7h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Associated Entities Information */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {/* Cliente */}
          {cliente && (
            <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-sm flex items-start gap-4">
              <div className="p-3 bg-blue-50 text-blue-600 rounded-xl mt-0.5">
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                  />
                </svg>
              </div>
              <div className="min-w-0">
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
                  Cliente
                </span>
                <Link
                  href={`/cliente/${cliente.id}`}
                  className="text-base font-bold text-gray-900 hover:text-blue-600 transition-colors"
                >
                  {cliente.nombre_completo}
                </Link>
                <p className="text-sm text-gray-500 mt-1">
                  {cliente.nro_telefono}
                </p>
                {cliente.email && (
                  <p className="text-sm text-gray-500 truncate">
                    {cliente.email}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Inversionistas */}
          <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-sm flex items-start gap-4">
            <div className="p-3 bg-sky-50 text-sky-600 rounded-xl mt-0.5">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
                Inversionistas
              </span>
              {prestamoInversionistas && prestamoInversionistas.length > 0 ? (
                <ul className="space-y-1.5 mt-1">
                  {prestamoInversionistas.map((pi) => (
                    <li
                      key={pi.id_inversionista}
                      className="text-sm text-gray-800 flex items-center justify-between gap-2"
                    >
                      <Link
                        href={`/inversionista/${pi.id_inversionista}`}
                        className="font-semibold text-gray-900 hover:text-blue-600 truncate"
                      >
                        {pi.nombre_completo || `ID: ${pi.id_inversionista}`}
                      </Link>
                      <span className="text-xs text-gray-500 whitespace-nowrap">
                        {formatCurrency(pi.monto_invertido)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-base font-bold text-gray-900 break-words leading-snug">
                  {nombresInversionistas || "No especificado"}
                </p>
              )}
            </div>
          </div>

          {/* Intermediario */}
          <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-sm flex items-start gap-4">
            <div className="p-3 bg-purple-50 text-purple-600 rounded-xl mt-0.5">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
                Intermediario
              </span>
              {intermediario ? (
                <>
                  <Link
                    href={`/intermediario/${intermediario.id}`}
                    className="text-base font-bold text-gray-900 hover:text-blue-600 transition-colors"
                  >
                    {intermediario.nombre_completo}
                  </Link>
                  <p className="text-xs text-purple-700 bg-purple-50 border border-purple-100 rounded-md px-2 py-0.5 inline-block mt-1.5 font-medium">
                    {formatComisionIntermediario(
                      prestamo.tipo_comision_intermediario,
                      prestamo.valor_comision_intermediario
                    )}
                  </p>
                </>
              ) : (
                <p className="text-sm italic text-gray-400 mt-1">
                  Sin intermediario
                </p>
              )}
            </div>
          </div>

          {/* Aval */}
          <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-sm flex items-start gap-4">
            <div className="p-3 bg-violet-50 text-violet-600 rounded-xl mt-0.5">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
                Aval
              </span>
              {aval ? (
                <>
                  <p className="text-base font-bold text-gray-900">
                    {aval.nombre_completo}
                  </p>
                  <p className="text-sm text-gray-500 mt-1">
                    {aval.nro_telefono}
                  </p>
                </>
              ) : (
                <p className="text-sm italic text-gray-400 mt-1">
                  Sin aval asignado
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Pending Payouts Banner for this Loan */}
        {liquidacionesPrestamo.filter((l) => l.estado === "pendiente").length >
          0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm text-amber-900">
              <span className="font-semibold">
                {
                  liquidacionesPrestamo.filter((l) => l.estado === "pendiente")
                    .length
                }{" "}
                liquidación(es) pendiente(s)
              </span>{" "}
              para este préstamo por un total de{" "}
              <span className="font-bold">
                {formatCurrency(
                  liquidacionesPrestamo
                    .filter((l) => l.estado === "pendiente")
                    .reduce(
                      (acc, item) =>
                        acc + (parseFloat(item.monto_total || "0") || 0),
                      0
                    )
                )}
              </span>
              .
            </div>
            <Link
              href="/liquidaciones"
              className="inline-flex items-center justify-center px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Ir a Liquidaciones →
            </Link>
          </div>
        )}

        {/* Payment Schedule Section */}
        {cronogramaPagos && (
          <div className="bg-white shadow-sm rounded-2xl border border-gray-200/80 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <h2 className="text-lg font-bold text-gray-900">
                Cronograma de Pagos
              </h2>

              {/* Badges Legend */}
              <div className="flex flex-wrap gap-2.5 items-center text-xs font-semibold text-gray-600">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-gray-200 bg-white">
                  <div className="w-3 h-3 rounded border border-gray-300" />
                  <span>Pendiente</span>
                </div>
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-green-200 bg-green-50/50">
                  <div
                    className="w-3 h-3 rounded"
                    style={{
                      backgroundColor: "#88F78A",
                      border: "1px solid #7be37e",
                    }}
                  />
                  <span>A tiempo o anticipado</span>
                </div>
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-yellow-200 bg-yellow-50/50">
                  <div
                    className="w-3 h-3 rounded"
                    style={{
                      backgroundColor: "#F3F57F",
                      border: "1px solid #dadc72",
                    }}
                  />
                  <span>1–5 días retraso</span>
                </div>
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-red-200 bg-red-50/50">
                  <div
                    className="w-3 h-3 rounded"
                    style={{
                      backgroundColor: "#fc9786",
                      border: "1px solid #e38879",
                    }}
                  />
                  <span>Más de 5 días retraso</span>
                </div>
              </div>
            </div>

            <div className="hidden md:block">
              <DataTable
                columns={columns}
                data={cronogramaPagos}
                pagination
                paginationPerPage={DEFAULT_ROWS_PER_PAGE}
                paginationRowsPerPageOptions={PAGINATION_ROWS_OPTIONS}
                paginationComponentOptions={paginationComponentOptions}
                customStyles={scheduleTableStyles}
                persistTableHead
                striped
                responsive
                conditionalRowStyles={conditionalRowStyles}
              />
            </div>

            <MobileCardList
              items={cronogramaPagos}
              getKey={(row) => row.id}
              emptyMessage="No hay cuotas en el cronograma."
              renderCard={(row) => {
                const pago = row.id_pago ? pagosById.get(row.id_pago) : undefined;
                const delayDays = getPaymentDelayDays(row);
                const isPaid = row.estado === "pagado";
                const isCancelled = row.estado === "cancelado";

                const cardAccent =
                  isPaid && delayDays !== null
                    ? delayDays > 5
                      ? "bg-red-50/50 border-red-200 border-l-4 border-l-red-500"
                      : delayDays >= 1
                      ? "bg-amber-50/60 border-amber-200 border-l-4 border-l-amber-400"
                      : "bg-emerald-50/50 border-emerald-200 border-l-4 border-l-emerald-500"
                    : isCancelled
                    ? "bg-gray-50 border-gray-200 opacity-75"
                    : "bg-white border-gray-200/80";

                const badgeStyle =
                  isPaid && delayDays !== null
                    ? delayDays > 5
                      ? "bg-red-100 text-red-800 border-red-200"
                      : delayDays >= 1
                      ? "bg-amber-100 text-amber-800 border-amber-200"
                      : "bg-emerald-100 text-emerald-800 border-emerald-200"
                    : isCancelled
                    ? "bg-gray-100 text-gray-600 border-gray-200"
                    : "bg-slate-100 text-slate-700 border-slate-200";

                const badgeLabel = isPaid
                  ? delayDays === null || delayDays < 1
                    ? "Pagado · A tiempo"
                    : `Pagado · ${delayDays}d retraso`
                  : isCancelled
                  ? "Cancelado"
                  : "Pendiente";

                return (
                  <div
                    className={`rounded-2xl border p-4 shadow-xs space-y-3 ${cardAccent}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-gray-900">
                          Cuota #{row.numero_cuota}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeStyle}`}
                        >
                          {badgeLabel}
                        </span>
                      </div>
                      <span className="text-sm font-bold text-gray-900 whitespace-nowrap">
                        {formatCurrency(row.monto_cuota)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                      <div>
                        <span className="text-gray-500 block">Capital</span>
                        <span className="font-semibold text-gray-900">
                          {formatCurrency(row.pago_capital)}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 block">Interés</span>
                        <span className="font-semibold text-gray-900">
                          {formatCurrency(row.pago_interes)}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 block">Fecha Límite</span>
                        <span className="font-medium text-gray-800">
                          {formatDateString(row.fecha_limite)}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 block">
                          {pago?.fecha ? "Fecha Pago" : "Saldo Restante"}
                        </span>
                        <span className="font-medium text-gray-800">
                          {pago?.fecha
                            ? formatDateString(pago.fecha)
                            : formatCurrency(row.saldo_capital_final)}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-black/5">
                      {isPaid ? (
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-gray-600">
                            Saldo:{" "}
                            <strong className="text-gray-900">
                              {formatCurrency(row.saldo_capital_final)}
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowDeletePaymentModal([true, row])}
                            className="bg-red-50 hover:bg-red-100 text-red-600 hover:text-red-700 font-semibold py-1.5 px-3 rounded-lg text-xs cursor-pointer border border-red-200 transition"
                          >
                            Eliminar Pago
                          </button>
                        </div>
                      ) : !isCancelled ? (
                        <button
                          type="button"
                          onClick={() => setShowPaymentModal([true, row])}
                          className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-xs cursor-pointer transition shadow-xs"
                        >
                          Registrar Pago
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              }}
            />
          </div>
        )}
      </div>

      {/* Delete Loan Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md p-4">
          <div className="bg-white p-6 rounded-2xl shadow-xl w-full max-w-md border border-gray-200/80">
            {success ? (
              <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm text-center font-medium">
                {success}
              </div>
            ) : (
              <>
                <h3 className="text-lg font-bold text-gray-900 mb-2">
                  ¿Eliminar Préstamo?
                </h3>
                <p className="mb-4 text-sm text-gray-600 leading-relaxed">
                  Esta acción es irreversible y eliminará todos los registros
                  asociados a este préstamo de forma permanente.
                </p>
                {deleteLoanError && (
                  <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-xs">
                    {deleteLoanError}
                  </div>
                )}
                <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                  <button
                    type="button"
                    disabled={deletingLoan}
                    className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold px-4 py-2 rounded-lg text-sm transition cursor-pointer disabled:opacity-50"
                    onClick={() => setShowModal(false)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={deletingLoan}
                    className="bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-2 rounded-lg text-sm transition shadow-sm cursor-pointer disabled:bg-gray-300"
                    onClick={deletePrestamo}
                  >
                    {deletingLoan ? "Eliminando..." : "Sí, eliminar"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Delete Payment Modal */}
      {showDeletePaymentModal[0] && showDeletePaymentModal[1] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md p-4">
          <div className="bg-white p-6 rounded-2xl shadow-xl w-full max-w-md border border-gray-200/80">
            <h3 className="text-lg font-bold text-gray-900 mb-2">
              ¿Eliminar Pago?
            </h3>
            <p className="mb-6 text-sm text-gray-600 leading-relaxed">
              ¿Estás seguro de que deseas eliminar el pago registrado para la
              cuota #{showDeletePaymentModal[1].numero_cuota}? Se restaurará el
              balance original de la deuda.
            </p>
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
              <button
                type="button"
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold px-4 py-2 rounded-lg text-sm transition cursor-pointer"
                onClick={() => setShowDeletePaymentModal([false, null])}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-2 rounded-lg text-sm transition shadow-sm cursor-pointer"
                onClick={async () => {
                  const paymentRow = showDeletePaymentModal[1];
                  setShowDeletePaymentModal([false, null]);
                  if (paymentRow?.id_pago) {
                    await deletePago(paymentRow.id_pago);
                  }
                }}
              >
                Sí, eliminar pago
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      <PaymentModal
        isOpen={showPaymentModal[0]}
        onClose={() => setShowPaymentModal([false, null])}
        rowData={showPaymentModal[1]}
        loanType={tipoPrestamo}
        onSave={async () => {
          try {
            await queryClient.invalidateQueries({ queryKey: ["prestamo"] });
            await queryClient.invalidateQueries({
              queryKey: ["prestamo-detail", prestamoId],
            });
            await queryClient.invalidateQueries({
              queryKey: ["prestamo", prestamoId],
            });
            await queryClient.invalidateQueries({ queryKey: ["pago"] });
            await queryClient.invalidateQueries({
              queryKey: ["inversionista"],
            });
            await queryClient.invalidateQueries({
              queryKey: ["pago-beneficiario"],
            });

            setActionStatus({
              type: "success",
              message:
                "Pago registrado y liquidaciones pendientes generadas exitosamente.",
            });
            setTimeout(() => setActionStatus(null), 3000);
          } catch (error) {
            console.error("Error invalidating queries:", error);
          }
        }}
      />
    </>
  );
}
