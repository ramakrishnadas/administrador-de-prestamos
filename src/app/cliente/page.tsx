"use client"

import { useQuery } from "@tanstack/react-query";
import { Cliente } from "../lib/defintions";
import DataTable from "react-data-table-component";
import React from "react";
import { fetchClientes } from "../lib/helpers";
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

export default function ClientesPage() {
  const router = useRouter();
  const [filterText, setFilterText] = React.useState('');
  const [resetPaginationToggle, setResetPaginationToggle] = React.useState(false);

  const handleClear = () => {
    if (filterText) {
      setResetPaginationToggle(!resetPaginationToggle);
      setFilterText('');
    }
  };

  const { data: clientes, isLoading, isError, refetch } = useQuery({ queryKey: ["cliente"], queryFn: fetchClientes });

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
          <p className="text-sm font-medium text-red-700">Error al cargar los clientes.</p>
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

  const clienteTableStyles = {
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
    { name: 'ID', selector: (row: Cliente) => row.id, minWidth: "60px", width: "60px", id: "id" },
    {
      name: 'Nombre Completo',
      selector: (row: Cliente) => row.nombre_completo,
      sortable: true,
      minWidth: "180px",
      grow: 2,
      wrap: true,
    },
    {
      name: 'Teléfono',
      selector: (row: Cliente) => row.nro_telefono,
      minWidth: "140px",
      wrap: true,
    },
    {
      name: 'Email',
      selector: (row: Cliente) => row.email ?? "",
      minWidth: "210px",
      grow: 2,
      wrap: true,
    },
    {
      name: 'Ocupación',
      selector: (row: Cliente) => row.ocupacion,
      sortable: true,
      minWidth: "145px",
      grow: 1,
      wrap: true,
    },
    {
      name: 'Dirección',
      selector: (row: Cliente) => row.direccion,
      minWidth: "180px",
      grow: 2,
      wrap: true,
    },
    {
      name: '',
      minWidth: "96px",
      width: "96px",
      cell: (row: Cliente) => (
        <Link
          href={`/cliente/${row.id}/editar`}
          onClick={(e) => e.stopPropagation()}
          className="whitespace-nowrap text-blue-600 hover:bg-blue-50 px-2.5 py-1 rounded-md text-sm font-medium transition-colors"
        >
          Editar
        </Link>
      ),
    },
  ];

  const filteredItems = (clientes ?? []).filter(
    (c: Cliente) =>
      (c.nombre_completo && c.nombre_completo.toLowerCase().includes(filterText.toLowerCase())) ||
      (c.nro_telefono && c.nro_telefono.toLowerCase().includes(filterText.toLowerCase()))
  );

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Clientes</h1>
        <Link
          href="/cliente/nuevo"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-sm shadow-blue-500/20 hover:shadow-md hover:shadow-blue-500/25 active:scale-98"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Registrar Cliente
        </Link>
      </div>

      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span className="text-sm text-gray-500">
            {filteredItems.length} {filteredItems.length === 1 ? "cliente" : "clientes"}
          </span>
          <FilterComponent
            onFilter={(e) => setFilterText(e.target.value)}
            onClear={handleClear}
            filterText={filterText}
            placeholder="Filtrar por nombre o teléfono..."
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
            customStyles={clienteTableStyles}
            persistTableHead
            onRowClicked={(row) => router.push(`/cliente/${row.id}`)}
            highlightOnHover
            pointerOnHover
            striped
            defaultSortFieldId="id"
            defaultSortAsc={true}
            noDataComponent={<div className="py-8 text-sm text-gray-500">No hay clientes para mostrar.</div>}
          />
        </div>

        <MobileCardList
          items={filteredItems}
          getKey={(row) => row.id}
          resetKey={`${filterText}-${resetPaginationToggle}`}
          emptyMessage="No hay clientes para mostrar."
          renderCard={(row) => (
            <div
              onClick={() => router.push(`/cliente/${row.id}`)}
              className="bg-white border border-gray-200/80 rounded-2xl p-4 shadow-xs active:scale-[0.99] transition cursor-pointer space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-gray-900 truncate">
                    {row.nombre_completo}
                  </p>
                  <p className="text-xs text-gray-400">Cliente #{row.id}</p>
                </div>
                {row.ocupacion && (
                  <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700">
                    {row.ocupacion}
                  </span>
                )}
              </div>

              <div className="space-y-1 text-xs text-gray-600">
                <p>
                  <span className="text-gray-400">Tel:</span>{" "}
                  <span className="font-medium text-gray-800">
                    {row.nro_telefono || "—"}
                  </span>
                </p>
                {row.email && (
                  <p className="truncate">
                    <span className="text-gray-400">Email:</span> {row.email}
                  </p>
                )}
                {row.direccion && (
                  <p className="line-clamp-2">
                    <span className="text-gray-400">Dirección:</span>{" "}
                    {row.direccion}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end pt-2 border-t border-gray-100">
                <Link
                  href={`/cliente/${row.id}/editar`}
                  onClick={(e) => e.stopPropagation()}
                  className="text-blue-600 hover:bg-blue-50 px-3 py-1 rounded-lg text-xs font-semibold transition-colors"
                >
                  Editar
                </Link>
              </div>
            </div>
          )}
        />
      </div>
    </div>
  );
}