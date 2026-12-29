"use client";

import { useQuery } from "@tanstack/react-query";
import { Inversionista } from "../lib/defintions";
import DataTable from "react-data-table-component";
import React from "react";
import { fetchInversionistas, formatCurrency } from "../lib/helpers";
import Link from "next/link";
import { useRouter } from "next/navigation";
import FilterComponent from "../components/FilterComponent";
import MobileCardList from "../components/MobileCardList";
import {
  dataTableCustomStyles,
  DEFAULT_ROWS_PER_PAGE,
  PAGINATION_ROWS_OPTIONS,
  paginationComponentOptions,
} from "../lib/tableStyles";

export default function InversionistasPage() {
  const router = useRouter();
  const [filterText, setFilterText] = React.useState("");
  const [resetPaginationToggle, setResetPaginationToggle] =
    React.useState(false);

  const handleClear = () => {
    if (filterText) {
      setResetPaginationToggle(!resetPaginationToggle);
      setFilterText("");
    }
  };

  const {
    data: inversionistas,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["inversionista"],
    queryFn: fetchInversionistas,
  });

  if (isLoading)
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-base font-medium text-gray-500">Cargando...</p>
      </div>
    );

  if (isError)
    return (
      <div className="max-w-7xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm font-medium text-red-700">
            Error al cargar los inversionistas.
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

  const columns = [
    {
      name: "ID",
      selector: (row: Inversionista) => row.id,
      width: "70px",
      id: "id",
    },
    {
      name: "Nombre Completo",
      selector: (row: Inversionista) => row.nombre_completo,
      sortable: true,
      minWidth: "180px",
      grow: 2,
    },
    {
      name: "Saldo Disponible",
      selector: (row: Inversionista) =>
        parseFloat(row.saldo_disponible ?? row.saldo ?? "0") || 0,
      sortable: true,
      minWidth: "155px",
      cell: (row: Inversionista) => (
        <span className="font-semibold text-green-700 whitespace-nowrap">
          {formatCurrency(row.saldo_disponible ?? row.saldo)}
        </span>
      ),
    },
    {
      name: "Capital Invertido",
      selector: (row: Inversionista) =>
        parseFloat(row.capital_invertido ?? "0") || 0,
      sortable: true,
      minWidth: "155px",
      cell: (row: Inversionista) => (
        <span className="font-medium text-blue-700 whitespace-nowrap">
          {formatCurrency(row.capital_invertido ?? 0)}
        </span>
      ),
    },
    {
      name: "Balance Total",
      selector: (row: Inversionista) =>
        parseFloat(row.balance_total ?? row.saldo ?? "0") || 0,
      sortable: true,
      minWidth: "145px",
      cell: (row: Inversionista) => (
        <span className="font-semibold text-gray-900 whitespace-nowrap">
          {formatCurrency(row.balance_total ?? row.saldo)}
        </span>
      ),
    },
    {
      name: "Por Liquidar",
      selector: (row: Inversionista) =>
        parseFloat(row.pendiente_por_liquidar ?? "0") || 0,
      sortable: true,
      minWidth: "135px",
      cell: (row: Inversionista) => {
        const val = parseFloat(row.pendiente_por_liquidar ?? "0") || 0;
        return val > 0 ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap">
            {formatCurrency(val)}
          </span>
        ) : (
          <span className="text-gray-400 text-xs whitespace-nowrap">$0.00</span>
        );
      },
    },
    {
      name: "",
      minWidth: "95px",
      width: "95px",
      cell: (row: Inversionista) => (
        <Link
          href={`/inversionista/${row.id}/editar`}
          onClick={(e) => e.stopPropagation()}
          className="whitespace-nowrap text-blue-600 hover:bg-blue-50 px-2.5 py-1 rounded-md text-sm font-medium transition-colors"
        >
          Editar
        </Link>
      ),
    },
  ];

  const filteredItems = (inversionistas ?? []).filter(
    (c: Inversionista) =>
      c.nombre_completo &&
      c.nombre_completo.toLowerCase().includes(filterText.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Inversionistas</h1>
        <Link
          href="/inversionista/nuevo"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-sm shadow-blue-500/20 hover:shadow-md hover:shadow-blue-500/25 active:scale-98"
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
          Registrar Inversionista
        </Link>
      </div>

      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span className="text-sm text-gray-500">
            {filteredItems.length}{" "}
            {filteredItems.length === 1 ? "inversionista" : "inversionistas"}
          </span>
          <FilterComponent
            onFilter={(e) => setFilterText(e.target.value)}
            onClear={handleClear}
            filterText={filterText}
            placeholder="Filtrar por nombre..."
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
            onRowClicked={(row) => router.push(`/inversionista/${row.id}`)}
            highlightOnHover
            pointerOnHover
            striped
            defaultSortFieldId="id"
            defaultSortAsc={true}
            noDataComponent={
              <div className="py-8 text-sm text-gray-500">
                No hay inversionistas para mostrar.
              </div>
            }
          />
        </div>

        <MobileCardList
          items={filteredItems}
          getKey={(row) => row.id}
          resetKey={`${filterText}-${resetPaginationToggle}`}
          emptyMessage="No hay inversionistas para mostrar."
          renderCard={(row) => {
            const porLiquidar =
              parseFloat(row.pendiente_por_liquidar ?? "0") || 0;
            return (
              <div
                onClick={() => router.push(`/inversionista/${row.id}`)}
                className="bg-white border border-gray-200/80 rounded-2xl p-4 shadow-xs active:scale-[0.99] transition cursor-pointer space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-900 truncate">
                      {row.nombre_completo}
                    </p>
                    <p className="text-xs text-gray-400">
                      Inversionista #{row.id}
                    </p>
                  </div>
                  {porLiquidar > 0 && (
                    <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                      Por liq: {formatCurrency(porLiquidar)}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                  <div>
                    <span className="text-gray-400 block">Saldo Disponible</span>
                    <span className="font-bold text-green-700">
                      {formatCurrency(row.saldo_disponible ?? row.saldo)}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 block">Capital Invertido</span>
                    <span className="font-semibold text-blue-700">
                      {formatCurrency(row.capital_invertido ?? 0)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-gray-100 text-xs">
                  <span className="text-gray-500">
                    Balance Total:{" "}
                    <strong className="text-gray-900">
                      {formatCurrency(row.balance_total ?? row.saldo)}
                    </strong>
                  </span>
                  <Link
                    href={`/inversionista/${row.id}/editar`}
                    onClick={(e) => e.stopPropagation()}
                    className="text-blue-600 hover:bg-blue-50 px-3 py-1 rounded-lg font-semibold transition-colors"
                  >
                    Editar
                  </Link>
                </div>
              </div>
            );
          }}
        />
      </div>
    </div>
  );
}
