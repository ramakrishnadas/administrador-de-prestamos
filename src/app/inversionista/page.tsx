"use client"

import { useQuery } from "@tanstack/react-query";
import { Inversionista } from "../lib/defintions";
import DataTable from "react-data-table-component";
import React from "react";
import { fetchInversionistas } from "../lib/helpers";
import Link from "next/link";
import FilterComponent from "../components/FilterComponent";
import {
  dataTableCustomStyles,
  DEFAULT_ROWS_PER_PAGE,
  PAGINATION_ROWS_OPTIONS,
  paginationComponentOptions,
} from "../lib/tableStyles";

export default function InversionistasPage() {
  const [filterText, setFilterText] = React.useState('');
  const [resetPaginationToggle, setResetPaginationToggle] = React.useState(false);

  const handleClear = () => {
    if (filterText) {
      setResetPaginationToggle(!resetPaginationToggle);
      setFilterText('');
    }
  };

  const { data: inversionistas, isLoading } = useQuery({ queryKey: ["inversionista"], queryFn: fetchInversionistas });

  if (isLoading)
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-base font-medium text-gray-500">Cargando...</p>
      </div>
    );

  const columns = [
    { name: 'ID', selector: (row: Inversionista) => row.id, width: "75px" },
    { name: 'Nombre Completo', selector: (row: Inversionista) => row.nombre_completo, sortable: true, grow: 2 },
    { name: 'Email', selector: (row: Inversionista) => row.email, grow: 2 },
    {
      name: 'Fecha de Registro',
      selector: (row: Inversionista) => {
        const date = new Date(row.fecha_registro);
        const onlyDate = date.toISOString().split('T')[0];
        return onlyDate;
      },
    },
    { name: 'Saldo', selector: (row: Inversionista) => row.saldo },
    {
      name: '',
      minWidth: "100px",
      width: "100px",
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
    (c: Inversionista) => c.nombre_completo && c.nombre_completo.toLowerCase().includes(filterText.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Inversionistas</h1>
        <Link
          href="/inversionista/nuevo"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-sm shadow-blue-500/20 hover:shadow-md hover:shadow-blue-500/25 active:scale-98"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Registrar Inversionista
        </Link>
      </div>

      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span className="text-sm text-gray-500">
            {filteredItems.length} {filteredItems.length === 1 ? "inversionista" : "inversionistas"}
          </span>
          <FilterComponent
            onFilter={(e) => setFilterText(e.target.value)}
            onClear={handleClear}
            filterText={filterText}
            placeholder="Filtrar por nombre..."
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
          customStyles={dataTableCustomStyles}
          persistTableHead
          onRowClicked={(row) => (window.location.href = `/inversionista/${row.id}`)}
          highlightOnHover
          pointerOnHover
          striped
          noDataComponent={<div className="py-8 text-sm text-gray-500">No hay inversionistas para mostrar.</div>}
        />
      </div>
    </div>
  );
}