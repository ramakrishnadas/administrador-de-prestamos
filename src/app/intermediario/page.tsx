"use client"

import { useQuery } from "@tanstack/react-query";
import { Intermediario } from "../lib/defintions";
import DataTable from "react-data-table-component";
import React from "react";
import { fetchIntermediarios } from "../lib/helpers";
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

export default function IntermediariosPage() {
  const router = useRouter();
  const [filterText, setFilterText] = React.useState('');
  const [resetPaginationToggle, setResetPaginationToggle] = React.useState(false);

  const handleClear = () => {
    if (filterText) {
      setResetPaginationToggle(!resetPaginationToggle);
      setFilterText('');
    }
  };

  const { data: intermediarios, isLoading, isError, refetch } = useQuery({ queryKey: ["intermediario"], queryFn: fetchIntermediarios });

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
          <p className="text-sm font-medium text-red-700">Error al cargar los intermediarios.</p>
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
    { name: 'ID', selector: (row: Intermediario) => row.id, width: "75px", id: "id" },
    { name: 'Nombre Completo', selector: (row: Intermediario) => row.nombre_completo, sortable: true, grow: 2 },
    { name: 'Nro. de Teléfono', selector: (row: Intermediario) => row.nro_telefono },
    { name: 'Email', selector: (row: Intermediario) => row.email ?? "", grow: 2 },
    {
      name: '',
      minWidth: "100px",
      width: "100px",
      cell: (row: Intermediario) => (
        <Link
          href={`/intermediario/${row.id}/editar`}
          onClick={(e) => e.stopPropagation()}
          className="whitespace-nowrap text-blue-600 hover:bg-blue-50 px-2.5 py-1 rounded-md text-sm font-medium transition-colors"
        >
          Editar
        </Link>
      ),
    },
  ];

  const filteredItems = (intermediarios ?? []).filter(
    (c: Intermediario) =>
      (c.nombre_completo && c.nombre_completo.toLowerCase().includes(filterText.toLowerCase())) ||
      (c.nro_telefono && c.nro_telefono.toLowerCase().includes(filterText.toLowerCase()))
  );

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Intermediarios</h1>
        <Link
          href="/intermediario/nuevo"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-sm shadow-blue-500/20 hover:shadow-md hover:shadow-blue-500/25 active:scale-98"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Registrar Intermediario
        </Link>
      </div>

      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span className="text-sm text-gray-500">
            {filteredItems.length} {filteredItems.length === 1 ? "intermediario" : "intermediarios"}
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
            customStyles={dataTableCustomStyles}
            persistTableHead
            onRowClicked={(row) => router.push(`/intermediario/${row.id}`)}
            highlightOnHover
            pointerOnHover
            striped
            defaultSortFieldId="id"
            defaultSortAsc={true}
            noDataComponent={<div className="py-8 text-sm text-gray-500">No hay intermediarios para mostrar.</div>}
          />
        </div>

        <MobileCardList
          items={filteredItems}
          getKey={(row) => row.id}
          resetKey={`${filterText}-${resetPaginationToggle}`}
          emptyMessage="No hay intermediarios para mostrar."
          renderCard={(row) => (
            <div
              onClick={() => router.push(`/intermediario/${row.id}`)}
              className="bg-white border border-gray-200/80 rounded-2xl p-4 shadow-xs active:scale-[0.99] transition cursor-pointer space-y-2.5"
            >
              <div>
                <p className="text-sm font-bold text-gray-900 truncate">
                  {row.nombre_completo}
                </p>
                <p className="text-xs text-gray-400">Intermediario #{row.id}</p>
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
              </div>

              <div className="flex items-center justify-end pt-2 border-t border-gray-100">
                <Link
                  href={`/intermediario/${row.id}/editar`}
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