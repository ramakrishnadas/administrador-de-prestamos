"use client";

import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import DataTable from "react-data-table-component";
import {
  fetchInversionistaById,
  fetchMovimientosInversionista,
  fetchPagosBeneficiario,
  formatCurrency,
  formatDateString,
  getEstadoLiquidacionLabel,
  getTipoMovimientoLabel,
} from "@/app/lib/helpers";
import {
  MovimientoInversionista,
  PagoBeneficiario,
} from "@/app/lib/defintions";
import MovimientoInversionistaModal, {
  ManualMovimientoTipo,
} from "@/app/components/MovimientoInversionistaModal";
import LiquidarBeneficiarioModal from "@/app/components/LiquidarBeneficiarioModal";
import MobileCardList from "@/app/components/MobileCardList";
import {
  dataTableCustomStyles,
  DEFAULT_ROWS_PER_PAGE,
  PAGINATION_ROWS_OPTIONS,
  paginationComponentOptions,
} from "@/app/lib/tableStyles";

export default function InversionistaViewPage() {
  const { id } = useParams();
  const inversionistaId =
    typeof id === "string" ? id : Array.isArray(id) ? id[0] : "";
  const router = useRouter();
  const queryClient = useQueryClient();

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [movModalOpen, setMovModalOpen] = useState(false);
  const [movInitialTipo, setMovInitialTipo] =
    useState<ManualMovimientoTipo>("deposito");
  const [payoutToSettle, setPayoutToSettle] =
    useState<PagoBeneficiario | null>(null);
  const [actionMsg, setActionMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const {
    data: inversionista,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["inversionista", inversionistaId],
    queryFn: () => fetchInversionistaById(inversionistaId),
    enabled: !!inversionistaId,
  });

  const { data: movimientos = [] } = useQuery({
    queryKey: ["movimiento-inversionista", inversionistaId],
    queryFn: () => fetchMovimientosInversionista(inversionistaId),
    enabled: !!inversionistaId,
  });

  const { data: liquidaciones = [] } = useQuery({
    queryKey: ["pago-beneficiario", "inversionista", inversionistaId],
    queryFn: () =>
      fetchPagosBeneficiario({ id_inversionista: inversionistaId }),
    enabled: !!inversionistaId,
  });

  const refreshInvestorData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["inversionista"] }),
      queryClient.invalidateQueries({
        queryKey: ["inversionista", inversionistaId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["movimiento-inversionista", inversionistaId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["pago-beneficiario"],
      }),
    ]);
  };

  async function revertPayout(payoutId: number) {
    setActionMsg(null);
    try {
      const res = await fetch(`/api/pago-beneficiario/${payoutId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revertir" }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "Error al revertir liquidación");
      }
      await refreshInvestorData();
      setActionMsg({
        type: "success",
        text: "Liquidación revertida a pendiente exitosamente.",
      });
      setTimeout(() => setActionMsg(null), 3500);
    } catch (err) {
      setActionMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Error al revertir",
      });
    }
  }

  async function deleteInversionista() {
    if (!inversionistaId) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/inversionista/${inversionistaId}`, {
        method: "DELETE",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "Error al eliminar inversionista");
      }

      await queryClient.invalidateQueries({ queryKey: ["inversionista"] });
      setSuccess("Inversionista eliminado exitosamente.");
      setTimeout(() => router.push("/inversionista"), 1200);
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Error al eliminar inversionista"
      );
    } finally {
      setDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-base font-medium text-gray-500">Cargando...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="max-w-md mx-auto mt-12 bg-red-50 border border-red-200 rounded-2xl p-6 text-center space-y-3">
        <p className="text-sm font-medium text-red-700">
          Error al cargar los datos del inversionista.
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition-colors cursor-pointer"
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (!inversionista) {
    return (
      <div className="text-center mt-12 max-w-md mx-auto bg-white p-8 rounded-2xl shadow-sm border border-gray-200/80">
        <h1 className="text-3xl font-extrabold text-red-600">404</h1>
        <h2 className="text-xl font-bold text-gray-900 mt-2">
          Inversionista no encontrado
        </h2>
        <p className="text-sm text-gray-500 mt-2">
          El inversionista que estás buscando no existe o fue eliminado.
        </p>
        <button
          type="button"
          className="mt-6 w-full bg-blue-600 text-white px-4 py-2.5 rounded-lg hover:bg-blue-700 text-sm font-semibold shadow-sm transition cursor-pointer"
          onClick={() => router.push("/inversionista")}
        >
          Volver a la lista de inversionistas
        </button>
      </div>
    );
  }

  const saldoDisponible =
    parseFloat(inversionista.saldo_disponible ?? inversionista.saldo ?? "0") ||
    0;
  const capitalInvertido =
    parseFloat(inversionista.capital_invertido ?? "0") || 0;
  const balanceTotal =
    parseFloat(inversionista.balance_total ?? String(saldoDisponible)) || 0;
  const pendientePorLiquidar =
    parseFloat(inversionista.pendiente_por_liquidar ?? "0") || 0;
  const gananciasPagadas =
    parseFloat(inversionista.ganancias_pagadas ?? "0") || 0;
  const gananciasReinvertidas =
    parseFloat(inversionista.ganancias_reinvertidas ?? "0") || 0;
  const formattedDate =
    formatDateString(inversionista.fecha_registro) || "N/A";

  const movColumns = [
    {
      name: "Fecha",
      selector: (row: MovimientoInversionista) => formatDateString(row.fecha),
      width: "115px",
    },
    {
      name: "Tipo",
      minWidth: "185px",
      cell: (row: MovimientoInversionista) => {
        const badgeStyle =
          row.tipo === "deposito" || row.tipo === "retorno_capital"
            ? "bg-green-50 text-green-700 border-green-200"
            : row.tipo === "reinversion_ganancia"
            ? "bg-blue-50 text-blue-700 border-blue-200"
            : row.tipo === "inversion_prestamo"
            ? "bg-indigo-50 text-indigo-700 border-indigo-200"
            : row.tipo === "retiro"
            ? "bg-red-50 text-red-700 border-red-200"
            : "bg-gray-100 text-gray-700 border-gray-200";
        return (
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${badgeStyle}`}
          >
            {getTipoMovimientoLabel(row.tipo)}
          </span>
        );
      },
    },
    {
      name: "Monto",
      minWidth: "130px",
      cell: (row: MovimientoInversionista) => {
        const num = parseFloat(row.monto || "0") || 0;
        const isOutflow =
          row.tipo === "retiro" ||
          row.tipo === "inversion_prestamo" ||
          (row.tipo === "ajuste" && num < 0);
        const absVal = Math.abs(num);
        return (
          <span
            className={`font-semibold whitespace-nowrap ${
              isOutflow ? "text-red-600" : "text-green-700"
            }`}
          >
            {isOutflow ? "-" : "+"}
            {formatCurrency(absVal)}
          </span>
        );
      },
    },
    {
      name: "Préstamo / Ref.",
      minWidth: "160px",
      cell: (row: MovimientoInversionista) => (
        <div className="text-xs text-gray-600 py-1">
          {row.id_prestamo ? (
            <Link
              href={`/prestamo/${row.id_prestamo}`}
              className="text-blue-600 hover:underline font-medium"
            >
              Préstamo #{row.id_prestamo}
            </Link>
          ) : (
            <span>{row.referencia || row.metodo_de_pago || "—"}</span>
          )}
        </div>
      ),
    },
    {
      name: "Notas",
      selector: (row: MovimientoInversionista) => row.notas || "—",
      grow: 2,
    },
  ];

  const liqColumns = [
    {
      name: "Préstamo",
      width: "120px",
      cell: (row: PagoBeneficiario) => (
        <Link
          href={`/prestamo/${row.id_prestamo}`}
          className="text-blue-600 hover:underline font-semibold text-sm whitespace-nowrap"
        >
          #{row.id_prestamo}
          {row.numero_cuota ? ` · C${row.numero_cuota}` : ""}
        </Link>
      ),
    },
    {
      name: "Cliente",
      selector: (row: PagoBeneficiario) => row.cliente_nombre || "—",
      minWidth: "150px",
    },
    {
      name: "Capital",
      minWidth: "120px",
      cell: (row: PagoBeneficiario) => (
        <span className="whitespace-nowrap">
          {formatCurrency(row.monto_capital)}
        </span>
      ),
    },
    {
      name: "Ganancia",
      minWidth: "120px",
      cell: (row: PagoBeneficiario) => (
        <span className="whitespace-nowrap text-green-700 font-medium">
          {formatCurrency(row.monto_ganancia)}
        </span>
      ),
    },
    {
      name: "Total",
      minWidth: "125px",
      cell: (row: PagoBeneficiario) => (
        <span className="font-semibold text-gray-900 whitespace-nowrap">
          {formatCurrency(row.monto_total)}
        </span>
      ),
    },
    {
      name: "Estado",
      minWidth: "120px",
      cell: (row: PagoBeneficiario) => {
        const badge =
          row.estado === "pendiente"
            ? "bg-amber-50 text-amber-700 border-amber-200"
            : row.estado === "pagado"
            ? "bg-green-50 text-green-700 border-green-200"
            : row.estado === "reinvirtio"
            ? "bg-blue-50 text-blue-700 border-blue-200"
            : row.estado === "mixto"
            ? "bg-indigo-50 text-indigo-700 border-indigo-200"
            : "bg-gray-100 text-gray-600 border-gray-200";
        return (
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${badge}`}
          >
            {getEstadoLiquidacionLabel(row.estado)}
          </span>
        );
      },
    },
    {
      name: "Acción",
      minWidth: "110px",
      width: "110px",
      cell: (row: PagoBeneficiario) =>
        row.estado === "pendiente" ? (
          <button
            type="button"
            onClick={() => setPayoutToSettle(row)}
            className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Liquidar
          </button>
        ) : (
          <button
            type="button"
            onClick={() => revertPayout(row.id)}
            className="px-2.5 py-1 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Revertir
          </button>
        ),
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header Card */}
      <div className="bg-white shadow-sm rounded-2xl p-6 border border-gray-200/80 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100 mb-2">
            Inversionista #{inversionista.id}
          </span>
          <h1 className="text-2xl font-bold text-gray-900">
            {inversionista.nombre_completo}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {inversionista.email || "Sin email"} · Registro: {formattedDate}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setMovInitialTipo("deposito");
              setMovModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white font-semibold px-3.5 py-2 rounded-lg text-sm transition shadow-sm cursor-pointer"
          >
            + Depósito
          </button>
          <button
            type="button"
            onClick={() => {
              setMovInitialTipo("retiro");
              setMovModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 font-semibold px-3.5 py-2 rounded-lg text-sm transition cursor-pointer"
          >
            − Retiro
          </button>
          <Link
            href={`/inversionista/${inversionista.id}/editar`}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-sm transition shadow-sm"
          >
            Editar
          </Link>
          <button
            type="button"
            className="bg-red-50 hover:bg-red-100 text-red-600 hover:text-red-700 border border-red-200 font-semibold px-4 py-2 rounded-lg text-sm transition cursor-pointer"
            onClick={() => {
              setDeleteError(null);
              setShowDeleteModal(true);
            }}
          >
            Eliminar
          </button>
        </div>
      </div>

      {actionMsg && (
        <div
          className={`px-4 py-3 rounded-xl text-sm border ${
            actionMsg.type === "success"
              ? "bg-green-50 border-green-200 text-green-700"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {actionMsg.text}
        </div>
      )}

      {/* 4 Capital KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-green-600">
            Saldo Disponible
          </p>
          <p className="text-2xl font-bold text-gray-900 mt-1.5">
            {formatCurrency(saldoDisponible)}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Listo para invertir o retirar
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Capital Invertido
          </p>
          <p className="text-2xl font-bold text-gray-900 mt-1.5">
            {formatCurrency(capitalInvertido)}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Colocado en préstamos activos
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Balance Total
          </p>
          <p className="text-2xl font-bold text-gray-900 mt-1.5">
            {formatCurrency(balanceTotal)}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Disponible + Invertido
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">
            Pendiente por Liquidar
          </p>
          <p className="text-2xl font-bold text-gray-900 mt-1.5">
            {formatCurrency(pendientePorLiquidar)}
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Ganancias: {formatCurrency(gananciasPagadas)} pagadas ·{" "}
            {formatCurrency(gananciasReinvertidas)} reinv.
          </p>
        </div>
      </div>

      {/* Liquidaciones del Inversionista */}
      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-gray-900">
              Liquidaciones y Ganancias
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Pagos 1-a-1 generados por cuotas de préstamos donde participa este
              inversionista.
            </p>
          </div>
          <Link
            href="/liquidaciones"
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
          >
            Ver todas →
          </Link>
        </div>
        <div className="hidden md:block">
          <DataTable
            columns={liqColumns}
            data={liquidaciones}
            pagination
            paginationPerPage={DEFAULT_ROWS_PER_PAGE}
            paginationRowsPerPageOptions={PAGINATION_ROWS_OPTIONS}
            paginationComponentOptions={paginationComponentOptions}
            customStyles={dataTableCustomStyles}
            persistTableHead
            highlightOnHover
            striped
            noDataComponent={
              <div className="py-8 text-sm text-gray-500">
                Aún no hay liquidaciones registradas para este inversionista.
              </div>
            }
          />
        </div>

        <MobileCardList
          items={liquidaciones}
          getKey={(row) => row.id}
          emptyMessage="Aún no hay liquidaciones registradas para este inversionista."
          renderCard={(row) => {
            const badge =
              row.estado === "pendiente"
                ? "bg-amber-50 text-amber-700 border-amber-200"
                : row.estado === "pagado"
                ? "bg-green-50 text-green-700 border-green-200"
                : row.estado === "reinvirtio"
                ? "bg-blue-50 text-blue-700 border-blue-200"
                : row.estado === "mixto"
                ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                : "bg-gray-100 text-gray-600 border-gray-200";
            return (
              <div className="bg-white border border-gray-200/80 rounded-2xl p-4 shadow-xs space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/prestamo/${row.id_prestamo}`}
                      className="text-sm font-bold text-blue-600 hover:underline"
                    >
                      Préstamo #{row.id_prestamo}
                      {row.numero_cuota ? ` · Cuota #${row.numero_cuota}` : ""}
                    </Link>
                    <p className="text-xs text-gray-500 truncate">
                      {row.cliente_nombre || "—"}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge}`}
                  >
                    {getEstadoLiquidacionLabel(row.estado)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-gray-400 block">Capital</span>
                    <span className="font-semibold text-gray-800">
                      {formatCurrency(row.monto_capital)}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 block">Ganancia</span>
                    <span className="font-semibold text-green-700">
                      {formatCurrency(row.monto_ganancia)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                  <span className="text-sm font-bold text-gray-900">
                    {formatCurrency(row.monto_total)}
                  </span>
                  {row.estado === "pendiente" ? (
                    <button
                      type="button"
                      onClick={() => setPayoutToSettle(row)}
                      className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Liquidar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => revertPayout(row.id)}
                      className="px-3 py-1.5 text-gray-600 hover:text-red-600 bg-gray-100 hover:bg-red-50 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Revertir
                    </button>
                  )}
                </div>
              </div>
            );
          }}
        />
      </div>

      {/* Historial de Movimientos de Capital */}
      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-gray-900">
              Movimientos de Capital
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Historial de depósitos, retiros, inversiones en préstamos,
              retornos de capital y reinversiones.
            </p>
          </div>
          <span className="text-xs text-gray-500">
            Total depositado: {formatCurrency(inversionista.total_depositado ?? 0)}
          </span>
        </div>
        <div className="hidden md:block">
          <DataTable
            columns={movColumns}
            data={movimientos}
            pagination
            paginationPerPage={DEFAULT_ROWS_PER_PAGE}
            paginationRowsPerPageOptions={PAGINATION_ROWS_OPTIONS}
            paginationComponentOptions={paginationComponentOptions}
            customStyles={dataTableCustomStyles}
            persistTableHead
            highlightOnHover
            striped
            noDataComponent={
              <div className="py-8 text-sm text-gray-500">
                Aún no hay movimientos registrados.
              </div>
            }
          />
        </div>

        <MobileCardList
          items={movimientos}
          getKey={(row) => row.id}
          emptyMessage="Aún no hay movimientos registrados."
          renderCard={(row) => {
            const num = parseFloat(row.monto || "0") || 0;
            const isOutflow =
              row.tipo === "retiro" ||
              row.tipo === "inversion_prestamo" ||
              (row.tipo === "ajuste" && num < 0);
            const badgeStyle =
              row.tipo === "deposito" || row.tipo === "retorno_capital"
                ? "bg-green-50 text-green-700 border-green-200"
                : row.tipo === "reinversion_ganancia"
                ? "bg-blue-50 text-blue-700 border-blue-200"
                : row.tipo === "inversion_prestamo"
                ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                : row.tipo === "retiro"
                ? "bg-red-50 text-red-700 border-red-200"
                : "bg-gray-100 text-gray-700 border-gray-200";
            return (
              <div className="bg-white border border-gray-200/80 rounded-2xl p-4 shadow-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badgeStyle}`}
                  >
                    {getTipoMovimientoLabel(row.tipo)}
                  </span>
                  <span
                    className={`text-sm font-bold whitespace-nowrap ${
                      isOutflow ? "text-red-600" : "text-green-700"
                    }`}
                  >
                    {isOutflow ? "-" : "+"}
                    {formatCurrency(Math.abs(num))}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>{formatDateString(row.fecha)}</span>
                  {row.id_prestamo ? (
                    <Link
                      href={`/prestamo/${row.id_prestamo}`}
                      className="text-blue-600 hover:underline font-medium"
                    >
                      Préstamo #{row.id_prestamo}
                    </Link>
                  ) : (
                    <span>{row.referencia || row.metodo_de_pago || "—"}</span>
                  )}
                </div>

                {row.notas && (
                  <p className="text-xs text-gray-600 pt-1.5 border-t border-gray-100">
                    {row.notas}
                  </p>
                )}
              </div>
            );
          }}
        />
      </div>

      {/* Movimiento Modal */}
      <MovimientoInversionistaModal
        isOpen={movModalOpen}
        onClose={() => setMovModalOpen(false)}
        inversionistaId={inversionista.id}
        inversionistaNombre={inversionista.nombre_completo}
        saldoDisponible={saldoDisponible}
        initialTipo={movInitialTipo}
        onSuccess={async () => {
          await refreshInvestorData();
          setActionMsg({
            type: "success",
            text: "Movimiento de capital registrado exitosamente.",
          });
          setTimeout(() => setActionMsg(null), 3500);
        }}
      />

      {/* Liquidar Payout Modal */}
      <LiquidarBeneficiarioModal
        isOpen={Boolean(payoutToSettle)}
        onClose={() => setPayoutToSettle(null)}
        payout={payoutToSettle}
        onSuccess={async () => {
          await refreshInvestorData();
          setActionMsg({
            type: "success",
            text: "Liquidación procesada exitosamente.",
          });
          setTimeout(() => setActionMsg(null), 3500);
        }}
      />

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md p-4">
          <div className="bg-white border border-gray-200/80 p-6 rounded-2xl shadow-xl w-full max-w-md">
            {success ? (
              <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm text-center font-medium">
                {success}
              </div>
            ) : (
              <>
                <h3 className="text-lg font-bold text-gray-900 mb-2">
                  Eliminar Inversionista
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  ¿Estás seguro de que deseas eliminar a{" "}
                  <span className="font-semibold text-gray-900">
                    {inversionista.nombre_completo}
                  </span>
                  ? Esta acción no se puede deshacer.
                </p>
                {deleteError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-xs mb-4">
                    {deleteError}
                  </div>
                )}
                <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                  <button
                    type="button"
                    disabled={deleting}
                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    onClick={() => setShowDeleteModal(false)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer disabled:bg-gray-300"
                    onClick={deleteInversionista}
                  >
                    {deleting ? "Eliminando..." : "Sí, eliminar"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
