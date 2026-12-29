"use client";

import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import DataTable from "react-data-table-component";
import {
  fetchIntermediarioById,
  fetchPagosBeneficiario,
  formatCurrency,
  formatDateString,
  getEstadoLiquidacionLabel,
} from "@/app/lib/helpers";
import { PagoBeneficiario } from "@/app/lib/defintions";
import LiquidarBeneficiarioModal from "@/app/components/LiquidarBeneficiarioModal";
import MobileCardList from "@/app/components/MobileCardList";
import {
  dataTableCustomStyles,
  DEFAULT_ROWS_PER_PAGE,
  PAGINATION_ROWS_OPTIONS,
  paginationComponentOptions,
} from "@/app/lib/tableStyles";

export default function IntermediarioViewPage() {
  const { id } = useParams();
  const intermediarioId =
    typeof id === "string" ? id : Array.isArray(id) ? id[0] : "";
  const router = useRouter();
  const queryClient = useQueryClient();

  const [showModal, setShowModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [payoutToSettle, setPayoutToSettle] =
    useState<PagoBeneficiario | null>(null);
  const [actionMsg, setActionMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const {
    data: intermediario,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["intermediario", intermediarioId],
    queryFn: () => fetchIntermediarioById(intermediarioId),
    enabled: !!intermediarioId,
  });

  const { data: comisiones = [] } = useQuery({
    queryKey: ["pago-beneficiario", "intermediario", intermediarioId],
    queryFn: () =>
      fetchPagosBeneficiario({ id_intermediario: intermediarioId }),
    enabled: !!intermediarioId,
  });

  const refreshData = async () => {
    await queryClient.invalidateQueries({ queryKey: ["pago-beneficiario"] });
  };

  async function revertPayout(payoutId: number) {
    setActionMsg(null);
    try {
      const res = await fetch(`/api/pago-beneficiario/${payoutId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revertir" }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "Error al revertir comisión");
      }
      await refreshData();
      setActionMsg({
        type: "success",
        text: "Comisión revertida a pendiente exitosamente.",
      });
      setTimeout(() => setActionMsg(null), 3500);
    } catch (err) {
      setActionMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Error al revertir",
      });
    }
  }

  async function deleteIntermediario() {
    if (!intermediarioId) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/intermediario/${intermediarioId}`, {
        method: "DELETE",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "Error al eliminar intermediario");
      }

      await queryClient.invalidateQueries({ queryKey: ["intermediario"] });
      setSuccess("Intermediario eliminado exitosamente.");
      setTimeout(() => router.push("/intermediario"), 1200);
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Error al eliminar intermediario"
      );
    } finally {
      setDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-base font-medium text-gray-500">Cargando...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="max-w-md mx-auto mt-12 bg-red-50 border border-red-200 rounded-2xl p-6 text-center space-y-3">
        <p className="text-sm font-medium text-red-700">
          Error al cargar los datos del intermediario.
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition-colors cursor-pointer"
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (!intermediario) {
    return (
      <div className="text-center mt-12 max-w-md mx-auto bg-white p-8 rounded-2xl shadow-sm border border-gray-200/80">
        <h1 className="text-3xl font-extrabold text-red-600">404</h1>
        <h2 className="text-xl font-bold text-gray-900 mt-2">
          Intermediario no encontrado
        </h2>
        <p className="text-sm text-gray-500 mt-2">
          El intermediario que estás buscando no existe o fue eliminado.
        </p>
        <button
          type="button"
          className="mt-6 w-full bg-blue-600 text-white px-4 py-2.5 rounded-lg hover:bg-blue-700 text-sm font-semibold shadow-sm transition cursor-pointer"
          onClick={() => router.push("/intermediario")}
        >
          Volver a la lista de intermediarios
        </button>
      </div>
    );
  }

  const totalPendiente = comisiones
    .filter((c) => c.estado === "pendiente")
    .reduce((sum, c) => sum + (parseFloat(c.monto_total || "0") || 0), 0);
  const totalPagado = comisiones
    .filter((c) => c.estado === "pagado")
    .reduce((sum, c) => sum + (parseFloat(c.monto_total || "0") || 0), 0);

  const columns = [
    {
      name: "Préstamo",
      width: "120px",
      cell: (row: PagoBeneficiario) => (
        <Link
          href={`/prestamo/${row.id_prestamo}`}
          className="text-blue-600 hover:underline font-semibold text-sm whitespace-nowrap"
        >
          #{row.id_prestamo}
          {row.numero_cuota ? ` · C${row.numero_cuota}` : ""}
        </Link>
      ),
    },
    {
      name: "Cliente",
      selector: (row: PagoBeneficiario) => row.cliente_nombre || "—",
      minWidth: "150px",
    },
    {
      name: "Comisión",
      minWidth: "130px",
      cell: (row: PagoBeneficiario) => (
        <span className="font-semibold text-gray-900 whitespace-nowrap">
          {formatCurrency(row.monto_total)}
        </span>
      ),
    },
    {
      name: "Estado",
      minWidth: "115px",
      cell: (row: PagoBeneficiario) => {
        const badge =
          row.estado === "pendiente"
            ? "bg-amber-50 text-amber-700 border-amber-200"
            : row.estado === "pagado"
            ? "bg-green-50 text-green-700 border-green-200"
            : "bg-gray-100 text-gray-600 border-gray-200";
        return (
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${badge}`}
          >
            {getEstadoLiquidacionLabel(row.estado)}
          </span>
        );
      },
    },
    {
      name: "Fecha Pago",
      selector: (row: PagoBeneficiario) =>
        formatDateString(row.fecha_pago) || "—",
      width: "115px",
    },
    {
      name: "Notas",
      selector: (row: PagoBeneficiario) => row.notas || "—",
      grow: 2,
    },
    {
      name: "Acción",
      minWidth: "110px",
      width: "110px",
      cell: (row: PagoBeneficiario) =>
        row.estado === "pendiente" ? (
          <button
            type="button"
            onClick={() => setPayoutToSettle(row)}
            className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Pagar
          </button>
        ) : (
          <button
            type="button"
            onClick={() => revertPayout(row.id)}
            className="px-2.5 py-1 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Revertir
          </button>
        ),
    },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="bg-white shadow-sm rounded-2xl p-6 border border-gray-200/80 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-100 mb-2">
            Intermediario #{intermediario.id}
          </span>
          <h1 className="text-2xl font-bold text-gray-900">
            {intermediario.nombre_completo}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href={`/intermediario/${intermediario.id}/editar`}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-sm transition shadow-sm"
          >
            Editar
          </Link>
          <button
            type="button"
            className="bg-red-50 hover:bg-red-100 text-red-600 hover:text-red-700 border border-red-200 font-semibold px-4 py-2 rounded-lg text-sm transition cursor-pointer"
            onClick={() => {
              setDeleteError(null);
              setShowModal(true);
            }}
          >
            Eliminar
          </button>
        </div>
      </div>

      {actionMsg && (
        <div
          className={`px-4 py-3 rounded-xl text-sm border ${
            actionMsg.type === "success"
              ? "bg-green-50 border-green-200 text-green-700"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {actionMsg.text}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
            Información de Contacto
          </p>
          <p className="text-sm font-medium text-gray-900">
            Tel: {intermediario.nro_telefono || "N/A"}
          </p>
          <p className="text-sm text-gray-600 truncate">
            {intermediario.email || "Sin email"}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">
            Comisiones Pendientes
          </p>
          <p className="text-2xl font-bold text-gray-900 mt-1.5">
            {formatCurrency(totalPendiente)}
          </p>
          <p className="text-xs text-gray-400 mt-1">Por pagar al intermediario</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-green-600">
            Comisiones Pagadas
          </p>
          <p className="text-2xl font-bold text-gray-900 mt-1.5">
            {formatCurrency(totalPagado)}
          </p>
          <p className="text-xs text-gray-400 mt-1">Total histórico liquidado</p>
        </div>
      </div>

      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-gray-900">
              Comisiones y Liquidaciones
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Detalle 1-a-1 de comisiones generadas por préstamos referidos.
            </p>
          </div>
          <Link
            href="/liquidaciones"
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
          >
            Ver todas →
          </Link>
        </div>
        <div className="hidden md:block">
          <DataTable
            columns={columns}
            data={comisiones}
            pagination
            paginationPerPage={DEFAULT_ROWS_PER_PAGE}
            paginationRowsPerPageOptions={PAGINATION_ROWS_OPTIONS}
            paginationComponentOptions={paginationComponentOptions}
            customStyles={dataTableCustomStyles}
            persistTableHead
            highlightOnHover
            striped
            noDataComponent={
              <div className="py-8 text-sm text-gray-500">
                Aún no hay comisiones registradas para este intermediario.
              </div>
            }
          />
        </div>

        <MobileCardList
          items={comisiones}
          getKey={(row) => row.id}
          emptyMessage="Aún no hay comisiones registradas para este intermediario."
          renderCard={(row) => {
            const badge =
              row.estado === "pendiente"
                ? "bg-amber-50 text-amber-700 border-amber-200"
                : row.estado === "pagado"
                ? "bg-green-50 text-green-700 border-green-200"
                : "bg-gray-100 text-gray-600 border-gray-200";
            return (
              <div className="bg-white border border-gray-200/80 rounded-2xl p-4 shadow-xs space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/prestamo/${row.id_prestamo}`}
                      className="text-sm font-bold text-blue-600 hover:underline"
                    >
                      Préstamo #{row.id_prestamo}
                      {row.numero_cuota ? ` · Cuota #${row.numero_cuota}` : ""}
                    </Link>
                    <p className="text-xs text-gray-500 truncate">
                      {row.cliente_nombre || "—"}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge}`}
                  >
                    {getEstadoLiquidacionLabel(row.estado)}
                  </span>
                </div>

                {row.notas && (
                  <p className="text-xs text-gray-600">{row.notas}</p>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                  <div>
                    <span className="text-sm font-bold text-gray-900 block">
                      {formatCurrency(row.monto_total)}
                    </span>
                    {row.fecha_pago && (
                      <span className="text-[11px] text-gray-400">
                        Pagado: {formatDateString(row.fecha_pago)}
                      </span>
                    )}
                  </div>
                  {row.estado === "pendiente" ? (
                    <button
                      type="button"
                      onClick={() => setPayoutToSettle(row)}
                      className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Pagar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => revertPayout(row.id)}
                      className="px-3 py-1.5 text-gray-600 hover:text-red-600 bg-gray-100 hover:bg-red-50 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Revertir
                    </button>
                  )}
                </div>
              </div>
            );
          }}
        />
      </div>

      <LiquidarBeneficiarioModal
        isOpen={Boolean(payoutToSettle)}
        onClose={() => setPayoutToSettle(null)}
        payout={payoutToSettle}
        onSuccess={async () => {
          await refreshData();
          setActionMsg({
            type: "success",
            text: "Comisión liquidada exitosamente.",
          });
          setTimeout(() => setActionMsg(null), 3500);
        }}
      />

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
                  Eliminar Intermediario
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  ¿Estás seguro de que deseas eliminar a{" "}
                  <span className="font-semibold text-gray-900">
                    {intermediario.nombre_completo}
                  </span>
                  ? Esta acción no se puede deshacer.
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
                    onClick={() => setShowModal(false)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer disabled:bg-gray-300"
                    onClick={deleteIntermediario}
                  >
                    {deleting ? "Eliminando..." : "Sí, eliminar"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
