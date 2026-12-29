"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import DataTable from "react-data-table-component";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchPagosBeneficiario,
  formatCurrency,
  formatDateString,
  getEstadoLiquidacionLabel,
  toTitleCaseWord,
} from "../lib/helpers";
import { PagoBeneficiario } from "../lib/defintions";
import FilterComponent from "../components/FilterComponent";
import MobileCardList from "../components/MobileCardList";
import LiquidarBeneficiarioModal from "../components/LiquidarBeneficiarioModal";
import {
  dataTableCustomStyles,
  DEFAULT_ROWS_PER_PAGE,
  PAGINATION_ROWS_OPTIONS,
  paginationComponentOptions,
} from "../lib/tableStyles";

type StatusTab = "pendiente" | "liquidados" | "todos";
type RoleFilter = "todos" | "inversionista" | "intermediario";

export default function LiquidacionesPage() {
  const queryClient = useQueryClient();
  const [statusTab, setStatusTab] = useState<StatusTab>("pendiente");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("todos");
  const [filterText, setFilterText] = useState("");
  const [resetPaginationToggle, setResetPaginationToggle] = useState(false);
  const [selectedPayout, setSelectedPayout] = useState<PagoBeneficiario | null>(
    null
  );
  const [revertingId, setRevertingId] = useState<number | null>(null);
  const [actionBanner, setActionBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const {
    data: allPayouts = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["pago-beneficiario"],
    queryFn: () => fetchPagosBeneficiario(),
  });

  const handleClear = () => {
    if (filterText) {
      setResetPaginationToggle(!resetPaginationToggle);
      setFilterText("");
    }
  };

  const refreshAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["pago-beneficiario"] }),
      queryClient.invalidateQueries({ queryKey: ["inversionista"] }),
      queryClient.invalidateQueries({ queryKey: ["movimiento-inversionista"] }),
    ]);
  };

  const handleRevert = async (payoutId: number) => {
    if (revertingId !== null) return;
    setRevertingId(payoutId);
    setActionBanner(null);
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
      await refreshAll();
      setActionBanner({
        type: "success",
        text: "Liquidación revertida a estado pendiente.",
      });
      setTimeout(() => setActionBanner(null), 3500);
    } catch (err) {
      setActionBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Error al revertir",
      });
    } finally {
      setRevertingId(null);
    }
  };

  const kpis = useMemo(() => {
    let pendingTotal = 0;
    let pendingCount = 0;
    let pendingInv = 0;
    let pendingInter = 0;
    let settledTotal = 0;

    for (const p of allPayouts) {
      const amt = parseFloat(p.monto_total || "0") || 0;
      if (p.estado === "pendiente") {
        pendingTotal += amt;
        pendingCount += 1;
        if (p.tipo_beneficiario === "inversionista") pendingInv += amt;
        else pendingInter += amt;
      } else if (
        p.estado === "pagado" ||
        p.estado === "reinvirtio" ||
        p.estado === "mixto"
      ) {
        settledTotal += amt;
      }
    }

    return {
      pendingTotal,
      pendingCount,
      pendingInv,
      pendingInter,
      settledTotal,
    };
  }, [allPayouts]);

  const filteredItems = useMemo(() => {
    const query = filterText.trim().toLowerCase();
    return allPayouts.filter((row) => {
      if (statusTab === "pendiente" && row.estado !== "pendiente") return false;
      if (
        statusTab === "liquidados" &&
        !["pagado", "reinvirtio", "mixto"].includes(row.estado)
      ) {
        return false;
      }
      if (roleFilter !== "todos" && row.tipo_beneficiario !== roleFilter) {
        return false;
      }
      if (!query) return true;

      const haystack = [
        String(row.id),
        `#${row.id_prestamo}`,
        row.beneficiario_nombre ?? "",
        row.cliente_nombre ?? "",
        row.referencia ?? "",
        row.notas ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [allPayouts, statusTab, roleFilter, filterText]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-base font-medium text-gray-500">Cargando...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="max-w-7xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm font-medium text-red-700">
            Error al cargar las liquidaciones.
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition-colors cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const columns = [
    {
      name: "Beneficiario",
      minWidth: "195px",
      grow: 2,
      cell: (row: PagoBeneficiario) => {
        const isInv = row.tipo_beneficiario === "inversionista";
        const href = isInv
          ? `/inversionista/${row.id_inversionista}`
          : `/intermediario/${row.id_intermediario}`;
        return (
          <div className="py-1.5 min-w-0">
            <Link
              href={href}
              className="font-semibold text-gray-900 hover:text-blue-600 block truncate"
            >
              {row.beneficiario_nombre || "—"}
            </Link>
            <span
              className={`inline-flex items-center px-2 py-0.2 rounded-full text-[11px] font-medium border mt-0.5 ${
                isInv
                  ? "bg-blue-50 text-blue-700 border-blue-100"
                  : "bg-purple-50 text-purple-700 border-purple-100"
              }`}
            >
              {isInv ? "Inversionista" : "Intermediario"}
            </span>
          </div>
        );
      },
    },
    {
      name: "Préstamo / Cliente",
      minWidth: "175px",
      grow: 1.5,
      cell: (row: PagoBeneficiario) => (
        <div className="py-1.5 min-w-0">
          <Link
            href={`/prestamo/${row.id_prestamo}`}
            className="text-blue-600 hover:underline font-semibold text-sm block whitespace-nowrap"
          >
            Préstamo #{row.id_prestamo}
            {row.numero_cuota ? ` · Cuota #${row.numero_cuota}` : ""}
          </Link>
          <span className="text-xs text-gray-500 block truncate">
            {row.cliente_nombre || "—"}
          </span>
        </div>
      ),
    },
    {
      name: "Capital",
      minWidth: "115px",
      selector: (row: PagoBeneficiario) =>
        parseFloat(row.monto_capital || "0") || 0,
      sortable: true,
      cell: (row: PagoBeneficiario) => (
        <span className="whitespace-nowrap text-gray-700">
          {formatCurrency(row.monto_capital)}
        </span>
      ),
    },
    {
      name: "Ganancia / Com.",
      minWidth: "135px",
      selector: (row: PagoBeneficiario) =>
        parseFloat(row.monto_ganancia || "0") || 0,
      sortable: true,
      cell: (row: PagoBeneficiario) => (
        <span className="whitespace-nowrap font-medium text-green-700">
          {formatCurrency(row.monto_ganancia)}
        </span>
      ),
    },
    {
      name: "Total",
      minWidth: "120px",
      selector: (row: PagoBeneficiario) =>
        parseFloat(row.monto_total || "0") || 0,
      sortable: true,
      cell: (row: PagoBeneficiario) => (
        <span className="whitespace-nowrap font-bold text-gray-900">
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
          <div className="py-1">
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${badge}`}
            >
              {getEstadoLiquidacionLabel(row.estado)}
            </span>
            {row.estado === "mixto" && (
              <span className="block text-[10px] text-gray-500 mt-0.5 whitespace-nowrap">
                Cap: {row.destino_capital === "saldo" ? "Saldo" : "Pagado"} · Gan:{" "}
                {row.destino_ganancia === "saldo" ? "Saldo" : "Pagado"}
              </span>
            )}
          </div>
        );
      },
    },
    {
      name: "Fecha / Método",
      minWidth: "135px",
      cell: (row: PagoBeneficiario) => (
        <div className="text-xs text-gray-600 py-1">
          <p className="font-medium text-gray-800 whitespace-nowrap">
            {row.fecha_pago
              ? formatDateString(row.fecha_pago)
              : row.pago_fecha
              ? `Cobro: ${formatDateString(row.pago_fecha)}`
              : "—"}
          </p>
          {(row.metodo_de_pago || row.referencia) && (
            <p className="text-gray-400 truncate max-w-[130px]">
              {[
                row.metodo_de_pago ? toTitleCaseWord(row.metodo_de_pago) : "",
                row.referencia,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </div>
      ),
    },
    {
      name: "Acción",
      minWidth: "110px",
      width: "110px",
      cell: (row: PagoBeneficiario) =>
        row.estado === "pendiente" ? (
          <button
            type="button"
            onClick={() => setSelectedPayout(row)}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-xs"
          >
            Liquidar
          </button>
        ) : (
          <button
            type="button"
            disabled={revertingId === row.id}
            onClick={() => handleRevert(row.id)}
            className="px-2.5 py-1 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            {revertingId === row.id ? "..." : "Revertir"}
          </button>
        ),
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Liquidaciones</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Control 1-a-1 de pagos, reinversiones y comisiones a inversionistas
            e intermediarios.
          </p>
        </div>
      </div>

      {actionBanner && (
        <div
          className={`px-4 py-3 rounded-xl text-sm border ${
            actionBanner.type === "success"
              ? "bg-green-50 border-green-200 text-green-700"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {actionBanner.text}
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">
            Total Pendiente
          </p>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            {formatCurrency(kpis.pendingTotal)}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            {kpis.pendingCount}{" "}
            {kpis.pendingCount === 1
              ? "liquidación pendiente"
              : "liquidaciones pendientes"}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Pendiente Inversionistas
          </p>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            {formatCurrency(kpis.pendingInv)}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Capital + ganancias por liquidar
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-purple-600">
            Pendiente Intermediarios
          </p>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            {formatCurrency(kpis.pendingInter)}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Comisiones pendientes de pago
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-green-600">
            Total Liquidado / Reinv.
          </p>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            {formatCurrency(kpis.settledTotal)}
          </p>
          <p className="text-xs text-gray-400 mt-1">Histórico procesado</p>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Tabs & Role Filter */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-xl bg-gray-100 p-1">
              {(
                [
                  { id: "pendiente", label: "Pendientes" },
                  { id: "liquidados", label: "Liquidados" },
                  { id: "todos", label: "Todos" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setStatusTab(tab.id);
                    setResetPaginationToggle((prev) => !prev);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    statusTab === tab.id
                      ? "bg-white text-gray-900 shadow-xs"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as RoleFilter);
                setResetPaginationToggle((prev) => !prev);
              }}
              aria-label="Filtrar por beneficiario"
              className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-medium text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              <option value="todos">Todos los beneficiarios</option>
              <option value="inversionista">Solo Inversionistas</option>
              <option value="intermediario">Solo Intermediarios</option>
            </select>
          </div>

          <FilterComponent
            onFilter={(e) => setFilterText(e.target.value)}
            onClear={handleClear}
            filterText={filterText}
            placeholder="Buscar beneficiario, cliente o #préstamo..."
          />
        </div>

        <div className="hidden md:block">
          <DataTable
            title=""
            columns={columns}
            data={filteredItems}
            pagination
            paginationResetDefaultPage={resetPaginationToggle}
            paginationPerPage={DEFAULT_ROWS_PER_PAGE}
            paginationRowsPerPageOptions={PAGINATION_ROWS_OPTIONS}
            paginationComponentOptions={paginationComponentOptions}
            customStyles={dataTableCustomStyles}
            persistTableHead
            highlightOnHover
            striped
            noDataComponent={
              <div className="py-10 text-sm text-gray-500">
                {statusTab === "pendiente"
                  ? "No hay liquidaciones pendientes por procesar."
                  : "No hay liquidaciones que coincidan con los filtros actuales."}
              </div>
            }
          />
        </div>

        <MobileCardList
          items={filteredItems}
          getKey={(row) => row.id}
          resetKey={`${statusTab}-${roleFilter}-${filterText}-${resetPaginationToggle}`}
          emptyMessage={
            statusTab === "pendiente"
              ? "No hay liquidaciones pendientes por procesar."
              : "No hay liquidaciones que coincidan con los filtros actuales."
          }
          renderCard={(row) => {
            const isInv = row.tipo_beneficiario === "inversionista";
            const href = isInv
              ? `/inversionista/${row.id_inversionista}`
              : `/intermediario/${row.id_intermediario}`;
            const statusBadge =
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
              <div className="bg-white border border-gray-200/80 rounded-2xl p-4 shadow-xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={href}
                      className="text-sm font-bold text-gray-900 hover:text-blue-600 block truncate"
                    >
                      {row.beneficiario_nombre || "—"}
                    </Link>
                    <span
                      className={`inline-flex items-center px-2 py-0.2 rounded-full text-[11px] font-medium border mt-0.5 ${
                        isInv
                          ? "bg-blue-50 text-blue-700 border-blue-100"
                          : "bg-purple-50 text-purple-700 border-purple-100"
                      }`}
                    >
                      {isInv ? "Inversionista" : "Intermediario"}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusBadge}`}
                  >
                    {getEstadoLiquidacionLabel(row.estado)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                  <div>
                    <span className="text-gray-400 block">Préstamo</span>
                    <Link
                      href={`/prestamo/${row.id_prestamo}`}
                      className="font-semibold text-blue-600 hover:underline"
                    >
                      #{row.id_prestamo}
                      {row.numero_cuota ? ` · Cuota #${row.numero_cuota}` : ""}
                    </Link>
                  </div>
                  <div>
                    <span className="text-gray-400 block">Cliente</span>
                    <span className="font-medium text-gray-700 truncate block">
                      {row.cliente_nombre || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 block">Capital</span>
                    <span className="font-semibold text-gray-800">
                      {formatCurrency(row.monto_capital)}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 block">
                      {isInv ? "Ganancia" : "Comisión"}
                    </span>
                    <span className="font-semibold text-green-700">
                      {formatCurrency(row.monto_ganancia)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-gray-100">
                  <div>
                    <span className="text-[11px] text-gray-400 block">
                      Total
                    </span>
                    <span className="text-base font-bold text-gray-900">
                      {formatCurrency(row.monto_total)}
                    </span>
                  </div>
                  {row.estado === "pendiente" ? (
                    <button
                      type="button"
                      onClick={() => setSelectedPayout(row)}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer shadow-xs"
                    >
                      Liquidar
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={revertingId === row.id}
                      onClick={() => handleRevert(row.id)}
                      className="px-3 py-1.5 text-gray-600 hover:text-red-600 bg-gray-100 hover:bg-red-50 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {revertingId === row.id ? "..." : "Revertir"}
                    </button>
                  )}
                </div>
              </div>
            );
          }}
        />
      </div>

      <LiquidarBeneficiarioModal
        isOpen={Boolean(selectedPayout)}
        onClose={() => setSelectedPayout(null)}
        payout={selectedPayout}
        onSuccess={async () => {
          await refreshAll();
          setActionBanner({
            type: "success",
            text: "Liquidación procesada exitosamente.",
          });
          setTimeout(() => setActionBanner(null), 3500);
        }}
      />
    </div>
  );
}
