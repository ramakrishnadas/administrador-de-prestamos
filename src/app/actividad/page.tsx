"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import DataTable from "react-data-table-component";
import { useQuery } from "@tanstack/react-query";
import { AuditLogEntry } from "../lib/defintions";
import {
  fetchAuditLogs,
  fetchUsuarios,
  formatDateTimeString,
  getAuditAccionLabel,
  getAuditEntidadLabel,
} from "../lib/helpers";
import FilterComponent from "../components/FilterComponent";
import MobileCardList from "../components/MobileCardList";
import {
  dataTableCustomStyles,
  DEFAULT_ROWS_PER_PAGE,
  PAGINATION_ROWS_OPTIONS,
  paginationComponentOptions,
} from "../lib/tableStyles";

const ENTIDAD_OPTIONS = [
  { value: "", label: "Todos los módulos" },
  { value: "prestamo", label: "Préstamos" },
  { value: "pago", label: "Pagos" },
  { value: "pago_beneficiario", label: "Liquidaciones" },
  { value: "movimiento_inversionista", label: "Capital Inv." },
  { value: "cliente", label: "Clientes" },
  { value: "inversionista", label: "Inversionistas" },
  { value: "intermediario", label: "Intermediarios" },
  { value: "aval", label: "Avales" },
  { value: "usuario", label: "Usuarios" },
];

const ACCION_OPTIONS = [
  { value: "", label: "Todas las acciones" },
  { value: "crear", label: "Creó" },
  { value: "editar", label: "Editó" },
  { value: "eliminar", label: "Eliminó" },
  { value: "registrar_pago", label: "Registró pago" },
  { value: "liquidar", label: "Liquidó" },
  { value: "revertir", label: "Revirtió" },
  { value: "deposito", label: "Depósito" },
  { value: "retiro", label: "Retiro" },
  { value: "ajuste", label: "Ajuste" },
];

function getEntityHref(entry: AuditLogEntry): string | null {
  if (entry.accion === "eliminar") return null;
  if (!entry.entidad_id) return null;
  switch (entry.entidad) {
    case "prestamo":
      return `/prestamo/${entry.entidad_id}`;
    case "cliente":
      return `/cliente/${entry.entidad_id}`;
    case "inversionista":
    case "movimiento_inversionista":
      return `/inversionista/${entry.entidad_id}`;
    case "intermediario":
      return `/intermediario/${entry.entidad_id}`;
    case "pago_beneficiario":
      return "/liquidaciones";
    default:
      return null;
  }
}

function getActionBadgeStyle(accion: string): string {
  switch (accion) {
    case "crear":
    case "registrar_pago":
    case "deposito":
      return "bg-green-50 text-green-700 border-green-200";
    case "editar":
    case "liquidar":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "revertir":
    case "ajuste":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "eliminar":
    case "retiro":
    case "cancelar":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-gray-100 text-gray-700 border-gray-200";
  }
}

export default function ActividadPage() {
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedEntidad, setSelectedEntidad] = useState("");
  const [selectedAccion, setSelectedAccion] = useState("");
  const [filterText, setFilterText] = useState("");
  const [resetPaginationToggle, setResetPaginationToggle] = useState(false);
  const [detailEntry, setDetailEntry] = useState<AuditLogEntry | null>(null);

  const { data: usuarios = [] } = useQuery({
    queryKey: ["usuario"],
    queryFn: fetchUsuarios,
  });

  const {
    data: logs = [],
    isLoading,
    isError,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["actividad", selectedUserId, selectedEntidad, selectedAccion],
    queryFn: () =>
      fetchAuditLogs({
        id_usuario: selectedUserId || undefined,
        entidad: selectedEntidad || undefined,
        accion: selectedAccion || undefined,
        limit: 300,
      }),
  });

  const handleClear = () => {
    if (filterText) {
      setResetPaginationToggle(!resetPaginationToggle);
      setFilterText("");
    }
  };

  const filteredLogs = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((entry) =>
      [
        entry.usuario_nombre,
        entry.usuario_email,
        entry.descripcion,
        entry.entidad,
        entry.accion,
        entry.entidad_id ? `#${entry.entidad_id}` : "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [logs, filterText]);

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
            Error al cargar la bitácora de actividad.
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
      name: "Fecha y Hora",
      minWidth: "145px",
      width: "145px",
      cell: (row: AuditLogEntry) => (
        <span className="text-xs text-gray-600 whitespace-nowrap">
          {formatDateTimeString(row.created_at)}
        </span>
      ),
    },
    {
      name: "Administrador",
      minWidth: "180px",
      grow: 1.2,
      cell: (row: AuditLogEntry) => (
        <div className="py-1.5 min-w-0">
          <p className="text-sm font-semibold text-gray-900 truncate">
            {row.usuario_nombre}
          </p>
          <p className="text-xs text-gray-400 truncate">{row.usuario_email}</p>
        </div>
      ),
    },
    {
      name: "Acción",
      minWidth: "125px",
      width: "125px",
      cell: (row: AuditLogEntry) => (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${getActionBadgeStyle(
            row.accion
          )}`}
        >
          {getAuditAccionLabel(row.accion)}
        </span>
      ),
    },
    {
      name: "Módulo",
      minWidth: "120px",
      width: "120px",
      cell: (row: AuditLogEntry) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 whitespace-nowrap">
          {getAuditEntidadLabel(row.entidad)}
        </span>
      ),
    },
    {
      name: "Descripción",
      minWidth: "260px",
      grow: 2.5,
      cell: (row: AuditLogEntry) => {
        const href = getEntityHref(row);
        return (
          <div className="py-1.5 text-sm text-gray-800 leading-snug">
            {href ? (
              <Link href={href} className="hover:text-blue-600 hover:underline">
                {row.descripcion}
              </Link>
            ) : (
              <span>{row.descripcion}</span>
            )}
          </div>
        );
      },
    },
    {
      name: "",
      minWidth: "95px",
      width: "95px",
      cell: (row: AuditLogEntry) =>
        row.detalles ? (
          <button
            type="button"
            onClick={() => setDetailEntry(row)}
            className="text-xs font-semibold text-blue-600 hover:bg-blue-50 px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            Detalles
          </button>
        ) : (
          <span className="text-xs text-gray-300">—</span>
        ),
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Bitácora de Actividad
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Registro de solo lectura de todas las operaciones realizadas por los
            administradores.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-lg text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          Actualizar
        </button>
      </div>

      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedUserId}
              onChange={(e) => {
                setSelectedUserId(e.target.value);
                setResetPaginationToggle((p) => !p);
              }}
              aria-label="Filtrar por administrador"
              className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-medium text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              <option value="">Todos los usuarios</option>
              {usuarios.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre_completo}
                </option>
              ))}
            </select>

            <select
              value={selectedEntidad}
              onChange={(e) => {
                setSelectedEntidad(e.target.value);
                setResetPaginationToggle((p) => !p);
              }}
              aria-label="Filtrar por módulo"
              className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-medium text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              {ENTIDAD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={selectedAccion}
              onChange={(e) => {
                setSelectedAccion(e.target.value);
                setResetPaginationToggle((p) => !p);
              }}
              aria-label="Filtrar por acción"
              className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-medium text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              {ACCION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <FilterComponent
            onFilter={(e) => setFilterText(e.target.value)}
            onClear={handleClear}
            filterText={filterText}
            placeholder="Buscar en descripción o usuario..."
          />
        </div>

        <div className="hidden md:block">
          <DataTable
            title=""
            columns={columns}
            data={filteredLogs}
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
                Aún no hay eventos registrados en la bitácora.
              </div>
            }
          />
        </div>

        <MobileCardList
          items={filteredLogs}
          getKey={(row) => row.id}
          resetKey={`${selectedUserId}-${selectedEntidad}-${selectedAccion}-${filterText}-${resetPaginationToggle}`}
          emptyMessage="Aún no hay eventos registrados en la bitácora."
          renderCard={(row) => {
            const href = getEntityHref(row);
            return (
              <div className="bg-white border border-gray-200/80 rounded-2xl p-4 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getActionBadgeStyle(
                        row.accion
                      )}`}
                    >
                      {getAuditAccionLabel(row.accion)}
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700">
                      {getAuditEntidadLabel(row.entidad)}
                    </span>
                  </div>
                  <span className="text-[11px] text-gray-400 whitespace-nowrap">
                    {formatDateTimeString(row.created_at)}
                  </span>
                </div>

                <div className="text-sm text-gray-800 leading-snug">
                  {href ? (
                    <Link
                      href={href}
                      className="font-medium text-gray-900 hover:text-blue-600 hover:underline"
                    >
                      {row.descripcion}
                    </Link>
                  ) : (
                    <p className="font-medium text-gray-900">
                      {row.descripcion}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                  <span className="text-gray-500 truncate">
                    Por:{" "}
                    <strong className="text-gray-700">
                      {row.usuario_nombre}
                    </strong>
                  </span>
                  {row.detalles && (
                    <button
                      type="button"
                      onClick={() => setDetailEntry(row)}
                      className="shrink-0 text-blue-600 hover:bg-blue-50 px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer"
                    >
                      Detalles
                    </button>
                  )}
                </div>
              </div>
            );
          }}
        />
      </div>

      {/* Details Modal */}
      {detailEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md p-4">
          <div className="bg-white border border-gray-200/80 rounded-2xl shadow-xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-start justify-between border-b border-gray-200 pb-3">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  Detalles del Evento #{detailEntry.id}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {detailEntry.usuario_nombre} ·{" "}
                  {formatDateTimeString(detailEntry.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailEntry(null)}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-lg transition-colors cursor-pointer"
                title="Cerrar"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <p className="text-sm text-gray-800 font-medium">
              {detailEntry.descripcion}
            </p>

            {detailEntry.detalles && (
              <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-4 divide-y divide-gray-200/60 max-h-72 overflow-y-auto">
                {Object.entries(detailEntry.detalles).map(([key, value]) => (
                  <div
                    key={key}
                    className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-4 text-xs"
                  >
                    <span className="font-semibold text-gray-500 uppercase tracking-wide">
                      {key.replace(/_/g, " ")}
                    </span>
                    <span className="text-gray-900 font-medium text-right break-all">
                      {value === null || value === undefined || value === ""
                        ? "—"
                        : typeof value === "object"
                        ? JSON.stringify(value)
                        : String(value)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-3 border-t border-gray-200">
              <button
                type="button"
                onClick={() => setDetailEntry(null)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-semibold transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
