"use client"

import { useQuery } from "@tanstack/react-query";
import { Pago } from "../lib/defintions";
import DataTable from "react-data-table-component";
import React from "react";
import { fetchPagos, formatCurrency, toTitleCaseWord, formatDateString } from "../lib/helpers";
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

export default function PagosPage() {
  const router = useRouter();
  const [filterText, setFilterText] = React.useState('');
  const [resetPaginationToggle, setResetPaginationToggle] = React.useState(false);

  const handleClear = () => {
    if (filterText) {
      setResetPaginationToggle(!resetPaginationToggle);
      setFilterText('');
    }
  };

  const { data: pagos, isLoading, isError, refetch } = useQuery({ queryKey: ["pago"], queryFn: fetchPagos });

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
          <p className="text-sm font-medium text-red-700">Error al cargar los pagos.</p>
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
    { name: 'ID de Préstamo', selector: (row: Pago) => row.id_prestamo, width: "140px" },
    { name: 'Método de Pago', selector: (row: Pago) => { return toTitleCaseWord(row.metodo_de_pago) }, sortable: true, grow: 2 },
    {
      name: 'Monto Pagado',
      selector: (row: Pago) => row.monto_total,
      sortable: true,
      format: (row: Pago) => formatCurrency(row.monto_total),
      sortFunction: (a: Pago, b: Pago) => parseFloat(a.monto_total) - parseFloat(b.monto_total),
    },
    {
      name: 'Monto Capital',
      selector: (row: Pago) => row.monto_capital,
      sortable: true,
      format: (row: Pago) => formatCurrency(row.monto_capital),
      sortFunction: (a: Pago, b: Pago) => parseFloat(a.monto_capital) - parseFloat(b.monto_capital),
    },
    {
      name: 'Monto Intereses',
      selector: (row: Pago) => row.monto_interes,
      sortable: true,
      format: (row: Pago) => formatCurrency(row.monto_interes),
      sortFunction: (a: Pago, b: Pago) => parseFloat(a.monto_interes) - parseFloat(b.monto_interes),
    },
    {
      name: 'Fecha',
      selector: (row: Pago) => formatDateString(row.fecha),
      grow: 2,
      sortable: true,
      id: "fecha",
      sortFunction: (a: Pago, b: Pago) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime(),
    },
  ];

  const filteredItems = (pagos ?? []).filter(
    (p: Pago) => p.id_prestamo && String(p.id_prestamo).toLowerCase().includes(filterText.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Pagos</h1>
        <Link
          href="/pago/nuevo"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-sm shadow-blue-500/20 hover:shadow-md hover:shadow-blue-500/25 active:scale-98"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Registrar Pago
        </Link>
      </div>

      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span className="text-sm text-gray-500">
            {filteredItems.length} {filteredItems.length === 1 ? "registro" : "registros"}
          </span>
          <FilterComponent
            onFilter={(e) => setFilterText(e.target.value)}
            onClear={handleClear}
            filterText={filterText}
            placeholder="Filtrar por ID de préstamo..."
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
            onRowClicked={(row) => router.push(`/prestamo/${row.id_prestamo}`)}
            highlightOnHover
            pointerOnHover
            striped
            defaultSortFieldId="fecha"
            defaultSortAsc={false}
            noDataComponent={<div className="py-8 text-sm text-gray-500">No hay pagos para mostrar.</div>}
          />
        </div>

        <MobileCardList
          items={filteredItems}
          getKey={(row) => row.id}
          resetKey={`${filterText}-${resetPaginationToggle}`}
          emptyMessage="No hay pagos para mostrar."
          renderCard={(row) => (
            <div
              onClick={() => router.push(`/prestamo/${row.id_prestamo}`)}
              className="bg-white border border-gray-200/80 rounded-2xl p-4 shadow-xs active:scale-[0.99] transition cursor-pointer space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-blue-700">
                  Préstamo #{row.id_prestamo}
                </span>
                <span className="text-sm font-bold text-gray-900">
                  {formatCurrency(row.monto_total)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                <div>
                  <span className="text-gray-400 block">Capital</span>
                  <span className="font-semibold text-gray-800">
                    {formatCurrency(row.monto_capital)}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block">Intereses</span>
                  <span className="font-semibold text-gray-800">
                    {formatCurrency(row.monto_interes)}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block">Método</span>
                  <span className="font-medium text-gray-700">
                    {toTitleCaseWord(row.metodo_de_pago)}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block">Fecha</span>
                  <span className="font-medium text-gray-700">
                    {formatDateString(row.fecha)}
                  </span>
                </div>
              </div>
            </div>
          )}
        />
      </div>
    </div>
  );
}