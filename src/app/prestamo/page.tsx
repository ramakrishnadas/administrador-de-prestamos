"use client";

import { useQuery } from "@tanstack/react-query";
import { Prestamo } from "../lib/defintions";
import DataTable from "react-data-table-component";
import React, { useMemo } from "react";
import {
  fetchPrestamos,
  formatCurrency,
  formatDateString,
  toTitleCaseWord,
} from "../lib/helpers";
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

export default function PrestamosPage() {
  const router = useRouter();
  const [filterText, setFilterText] = React.useState("");
  const [resetPaginationToggle, setResetPaginationToggle] =
    React.useState(false);
  const [tipoPrestamoFilter, setTipoPrestamoFilter] =
    React.useState<string>("Todos");

  const handleClear = () => {
    if (filterText) {
      setResetPaginationToggle((prev) => !prev);
      setFilterText("");
    }
  };

  const {
    data: prestamos = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({ queryKey: ["prestamo"], queryFn: fetchPrestamos });

  const availableTipos = useMemo(() => {
    const names = new Set<string>(["Financiamiento", "Reditos"]);
    for (const p of prestamos) {
      if (p.tipo_prestamo_nombre) names.add(p.tipo_prestamo_nombre);
    }
    return Array.from(names);
  }, [prestamos]);

  const filteredItems = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return prestamos.filter((p: Prestamo) => {
      const clientName = (p.cliente_nombre ?? "").toLowerCase();
      const matchesTextFilter = !q || clientName.includes(q);
      const matchesTipoPrestamoFilter =
        tipoPrestamoFilter === "Todos" ||
        p.tipo_prestamo_nombre === tipoPrestamoFilter;

      return matchesTextFilter && matchesTipoPrestamoFilter;
    });
  }, [prestamos, filterText, tipoPrestamoFilter]);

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
            Error al cargar los préstamos.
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

  const prestamoTableStyles = {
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
    { name: "ID", selector: (row: Prestamo) => row.id, width: "58px", id: "id" },
    {
      name: "Cliente",
      selector: (row: Prestamo) => row.cliente_nombre ?? "",
      sortable: true,
      minWidth: "165px",
      grow: 2,
      wrap: true,
    },
    {
      name: "Tipo de Préstamo",
      selector: (row: Prestamo) => row.tipo_prestamo_nombre ?? "",
      minWidth: "170px",
      sortable: true,
    },
    {
      name: "Monto",
      selector: (row: Prestamo) => row.monto,
      sortable: true,
      minWidth: "130px",
      format: (row: Prestamo) => formatCurrency(row.monto),
      sortFunction: (a: Prestamo, b: Prestamo) =>
        parseFloat(a.monto) - parseFloat(b.monto),
    },
    {
      name: "Tasa de Interés",
      selector: (row: Prestamo) =>
        `${parseFloat((parseFloat(row.tasa_interes) * 100).toFixed(2))}%`,
      minWidth: "135px",
      width: "135px",
    },
    {
      name: "Periodicidad",
      selector: (row: Prestamo) => toTitleCaseWord(row.periodicidad),
      minWidth: "120px",
      width: "120px",
    },
    {
      name: "Plazo",
      selector: (row: Prestamo) => row.plazo,
      minWidth: "72px",
      width: "72px",
    },
    {
      name: "Saldo",
      selector: (row: Prestamo) => row.saldo,
      sortable: true,
      minWidth: "130px",
      format: (row: Prestamo) => formatCurrency(row.saldo),
      sortFunction: (a: Prestamo, b: Prestamo) =>
        parseFloat(a.saldo) - parseFloat(b.saldo),
    },
    {
      name: "Último Pago",
      selector: (row: Prestamo) =>
        row.ultimo_pago ? formatDateString(row.ultimo_pago) : "N/A",
      minWidth: "120px",
      width: "120px",
    },
    {
      name: "",
      minWidth: "100px",
      width: "100px",
      cell: (row: Prestamo) => (
        <Link
          href={`/prestamo/${row.id}/editar`}
          onClick={(e) => e.stopPropagation()}
          className="whitespace-nowrap text-blue-600 hover:bg-blue-50 px-2.5 py-1 rounded-md text-sm font-medium transition-colors"
        >
          Editar
        </Link>
      ),
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Préstamos</h1>
        <Link
          href="/prestamo/nuevo"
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
          Registrar Préstamo
        </Link>
      </div>

      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <label
              htmlFor="tipo-prestamo-filter"
              className="text-sm font-medium text-gray-600 whitespace-nowrap"
            >
              Tipo de préstamo:
            </label>
            <select
              id="tipo-prestamo-filter"
              value={tipoPrestamoFilter}
              onChange={(e) => {
                setTipoPrestamoFilter(e.target.value);
                setResetPaginationToggle((prev) => !prev);
              }}
              className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer"
            >
              <option value="Todos">Todos</option>
              {availableTipos.map((nombre) => (
                <option key={nombre} value={nombre}>
                  {nombre === "Reditos" ? "Réditos" : nombre}
                </option>
              ))}
            </select>
            <span className="hidden md:inline text-sm text-gray-400 ml-2">
              {filteredItems.length}{" "}
              {filteredItems.length === 1 ? "préstamo" : "préstamos"}
            </span>
          </div>

          <FilterComponent
            onFilter={(e) => setFilterText(e.target.value)}
            onClear={handleClear}
            filterText={filterText}
            placeholder="Filtrar por cliente..."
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
            customStyles={prestamoTableStyles}
            persistTableHead
            onRowClicked={(row) => router.push(`/prestamo/${row.id}`)}
            highlightOnHover
            pointerOnHover
            striped
            defaultSortFieldId="id"
            defaultSortAsc={true}
            noDataComponent={
              <div className="py-8 text-sm text-gray-500">
                No hay préstamos para mostrar.
              </div>
            }
          />
        </div>

        <MobileCardList
          items={filteredItems}
          getKey={(row) => row.id}
          resetKey={`${filterText}-${tipoPrestamoFilter}-${resetPaginationToggle}`}
          emptyMessage="No hay préstamos para mostrar."
          renderCard={(row) => {
            const isReditos = row.tipo_prestamo_nombre === "Reditos";
            const tasaPct = parseFloat(
              (parseFloat(row.tasa_interes) * 100).toFixed(2)
            );
            return (
              <div
                onClick={() => router.push(`/prestamo/${row.id}`)}
                className="bg-white border border-gray-200/80 rounded-2xl p-4 shadow-xs active:scale-[0.99] transition cursor-pointer space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-900 truncate">
                      {row.cliente_nombre || "Sin cliente"}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Préstamo #{row.id}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      isReditos
                        ? "bg-purple-50 text-purple-700 border-purple-200"
                        : "bg-blue-50 text-blue-700 border-blue-200"
                    }`}
                  >
                    {isReditos ? "Réditos" : row.tipo_prestamo_nombre || "N/A"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                  <div>
                    <span className="text-gray-400 block">Monto</span>
                    <span className="font-semibold text-gray-800">
                      {formatCurrency(row.monto)}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 block">Saldo</span>
                    <span className="font-bold text-gray-900">
                      {formatCurrency(row.saldo)}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 block">Periodicidad</span>
                    <span className="font-medium text-gray-700">
                      {toTitleCaseWord(row.periodicidad)}
                      {row.plazo > 0 ? ` · ${row.plazo}` : ""}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 block">Último Pago</span>
                    <span className="font-medium text-gray-700">
                      {row.ultimo_pago
                        ? formatDateString(row.ultimo_pago)
                        : "N/A"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-gray-100 text-xs">
                  <span className="text-gray-500">
                    Tasa: <strong className="text-gray-800">{tasaPct}%</strong>
                  </span>
                  <Link
                    href={`/prestamo/${row.id}/editar`}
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
