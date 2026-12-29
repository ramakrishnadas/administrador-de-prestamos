"use client";

import { useQuery } from "@tanstack/react-query";
import { Cliente, Prestamo, TipoPrestamo } from "../lib/defintions";
import DataTable from "react-data-table-component";
import React from "react";
import {
  fetchClientes,
  fetchPrestamos,
  fetchTiposPrestamo,
  formatDateString,
  toTitleCaseWord,
} from "../lib/helpers";
import Link from "next/link";
import { useRouter } from "next/navigation";
import FilterComponent from "../components/FilterComponent";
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
  const [tipoPrestamoFilter, setTipoPrestamoFilter] = React.useState<string>("Todos");

  const handleClear = () => {
    if (filterText) {
      setResetPaginationToggle((prev) => !prev);
      setFilterText("");
    }
  };

  const {
    data: prestamos,
    isLoading: isLoadingPrestamos,
    isError: isErrorPrestamos,
    refetch: refetchPrestamos,
  } = useQuery({ queryKey: ["prestamo"], queryFn: fetchPrestamos });

  const {
    data: tipoprestamos,
    isLoading: isLoadingTipoPrestamos,
    isError: isErrorTipos,
    refetch: refetchTipos,
  } = useQuery({ queryKey: ["tipo_prestamo"], queryFn: fetchTiposPrestamo });

  const {
    data: clientes,
    isLoading: isLoadingClientes,
    isError: isErrorClientes,
    refetch: refetchClientes,
  } = useQuery({ queryKey: ["cliente"], queryFn: fetchClientes });

  if (isLoadingPrestamos || isLoadingTipoPrestamos || isLoadingClientes) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-base font-medium text-gray-500">Cargando...</p>
      </div>
    );
  }

  if (isErrorPrestamos || isErrorTipos || isErrorClientes) {
    return (
      <div className="max-w-7xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm font-medium text-red-700">
            Error al cargar los préstamos.
          </p>
          <button
            type="button"
            onClick={() => {
              refetchPrestamos();
              refetchTipos();
              refetchClientes();
            }}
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
      selector: (row: Prestamo) => {
        const cliente = clientes?.find((c: Cliente) => c.id === row.id_cliente);
        return cliente?.nombre_completo ?? "";
      },
      sortable: true,
      minWidth: "165px",
      grow: 2,
      wrap: true,
    },
    {
      name: "Tipo de Préstamo",
      selector: (row: Prestamo) => {
        const tipoPrestamo = tipoprestamos?.find(
          (tipo: TipoPrestamo) => tipo.id === row.id_tipo_prestamo
        );
        return tipoPrestamo?.nombre ?? "";
      },
      minWidth: "170px",
      sortable: true,
    },
    {
      name: "Monto",
      selector: (row: Prestamo) => row.monto,
      sortable: true,
      minWidth: "130px",
      format: (row: Prestamo) =>
        new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: "USD",
        }).format(parseFloat(row.monto)),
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
      format: (row: Prestamo) =>
        new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: "USD",
        }).format(parseFloat(row.saldo)),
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

  const filteredItems = (prestamos ?? []).filter((p: Prestamo) => {
    const cliente = clientes?.find((c: Cliente) => c.id === p.id_cliente);
    const clientName = cliente ? cliente.nombre_completo.toLowerCase() : "";
    const tipoPrestamo = tipoprestamos?.find(
      (tipo: TipoPrestamo) => tipo.id === p.id_tipo_prestamo
    );

    const matchesTextFilter = clientName.includes(filterText.toLowerCase());
    const matchesTipoPrestamoFilter =
      tipoPrestamoFilter === "Todos" ||
      tipoPrestamo?.nombre === tipoPrestamoFilter;

    return matchesTextFilter && matchesTipoPrestamoFilter;
  });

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
              {(tipoprestamos ?? []).map((tp: TipoPrestamo) => (
                <option key={tp.id} value={tp.nombre}>
                  {tp.nombre === "Reditos" ? "Réditos" : tp.nombre}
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
    </div>
  );
}
