"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Aval } from "../lib/defintions";
import DataTable, { ExpanderComponentProps } from "react-data-table-component";
import React from "react";
import { fetchAvales } from "../lib/helpers";
import Link from "next/link";
import FilterComponent from "../components/FilterComponent";
import {
  dataTableCustomStyles,
  DEFAULT_ROWS_PER_PAGE,
  PAGINATION_ROWS_OPTIONS,
  paginationComponentOptions,
} from "../lib/tableStyles";

const ExpandedComponent: React.FC<ExpanderComponentProps<Aval>> = ({ data }) => {
  const [success, setSuccess] = React.useState<string | null>(null);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [showModal, setShowModal] = React.useState(false);

  const queryClient = useQueryClient();

  async function deleteAval() {
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/aval/${data.id}`, { method: "DELETE" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Error al eliminar aval");

      setSuccess("Aval eliminado exitosamente.");
      setTimeout(() => {
        setShowModal(false);
        queryClient.invalidateQueries({ queryKey: ["aval"] });
      }, 1000);
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : "Error al eliminar aval"
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="bg-slate-50/80 border-b border-gray-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-sm text-gray-700">
        <div className="flex flex-wrap gap-x-8 gap-y-2">
          <p>
            <span className="font-semibold text-gray-900">Domicilio:</span>{" "}
            {data.domicilio || "N/A"}
          </p>
          <p>
            <span className="font-semibold text-gray-900">Domicilio Laboral:</span>{" "}
            {data.domicilio_laboral || "N/A"}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href={`/aval/${data.id}/editar`}
            className="px-3.5 py-1.5 text-sm font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg border border-blue-100 transition-colors"
          >
            Editar
          </Link>
          <button
            type="button"
            className="px-3.5 py-1.5 text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg border border-red-100 transition-colors cursor-pointer"
            onClick={() => setShowModal(true)}
          >
            Eliminar
          </button>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md p-4">
          <div className="bg-white border border-gray-200/80 p-6 rounded-2xl shadow-xl w-full max-w-md">
            {success ? (
              <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm text-center font-medium">
                {success}
              </div>
            ) : (
              <>
                <h3 className="text-lg font-bold text-gray-900 mb-2">
                  Eliminar Aval
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  ¿Estás seguro de que deseas eliminar a <span className="font-semibold text-gray-900">{data.nombre_completo}</span>? Esta acción no se puede deshacer.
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
                    onClick={() => {
                      setDeleteError(null);
                      setShowModal(false);
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer disabled:bg-gray-300"
                    onClick={deleteAval}
                  >
                    {deleting ? "Eliminando..." : "Sí, eliminar"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default function AvalesPage() {
  const [filterText, setFilterText] = React.useState('');
  const [resetPaginationToggle, setResetPaginationToggle] = React.useState(false);
  const [currentRow, setCurrentRow] = React.useState<Aval | null>(null);

  const handleClear = () => {
    if (filterText) {
      setResetPaginationToggle(!resetPaginationToggle);
      setFilterText('');
    }
  };

  const { data: avales, isLoading, isError, refetch } = useQuery({ queryKey: ["aval"], queryFn: fetchAvales });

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
          <p className="text-sm font-medium text-red-700">Error al cargar los avales.</p>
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
    { name: 'ID', selector: (row: Aval) => row.id, width: "75px", id: "id" },
    { name: 'Nombre Completo', selector: (row: Aval) => row.nombre_completo, sortable: true, grow: 2 },
    { name: 'Nro. de Teléfono', selector: (row: Aval) => row.nro_telefono },
    { name: 'Ocupación', selector: (row: Aval) => row.ocupacion, sortable: true },
    { name: 'Enlace de Comprobante', selector: (row: Aval) => row.link_comprobante, grow: 2, wrap: true },
  ];

  const filteredItems = (avales ?? []).filter(
    (c: Aval) =>
      (c.nombre_completo && c.nombre_completo.toLowerCase().includes(filterText.toLowerCase())) ||
      (c.nro_telefono && c.nro_telefono.toLowerCase().includes(filterText.toLowerCase()))
  );

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Avales</h1>
        <Link
          href="/aval/nuevo"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-sm shadow-blue-500/20 hover:shadow-md hover:shadow-blue-500/25 active:scale-98"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Registrar Aval
        </Link>
      </div>

      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span className="text-sm text-gray-500">
            {filteredItems.length} {filteredItems.length === 1 ? "aval" : "avales"}
          </span>
          <FilterComponent
            onFilter={(e) => setFilterText(e.target.value)}
            onClear={handleClear}
            filterText={filterText}
            placeholder="Filtrar por nombre o teléfono..."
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
          highlightOnHover
          pointerOnHover
          striped
          expandableRows
          expandableRowExpanded={(row) => row.id === currentRow?.id}
          expandableRowsComponent={ExpandedComponent}
          onRowExpandToggled={(expanded, row) => setCurrentRow(expanded ? row : null)}
          expandOnRowClicked
          defaultSortFieldId="id"
          defaultSortAsc={true}
          noDataComponent={<div className="py-8 text-sm text-gray-500">No hay avales para mostrar.</div>}
        />
      </div>
    </div>
  );
}