"use client";

import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchClienteById } from "@/app/lib/helpers";

export default function ClienteViewPage() {
  const { id } = useParams();
  const clienteId = typeof id === "string" ? id : Array.isArray(id) ? id[0] : "";
  const router = useRouter();
  const queryClient = useQueryClient();

  const [showModal, setShowModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const {
    data: cliente,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["cliente", clienteId],
    queryFn: () => fetchClienteById(clienteId),
    enabled: !!clienteId,
  });

  async function deleteClient() {
    if (!clienteId) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/cliente/${clienteId}`, {
        method: "DELETE",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Error al eliminar cliente");

      await queryClient.invalidateQueries({ queryKey: ["cliente"] });
      setSuccess("Cliente eliminado exitosamente.");
      setTimeout(() => router.push("/cliente"), 1200);
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : "Error al eliminar cliente"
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
          Error al cargar los datos del cliente.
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

  if (!cliente) {
    return (
      <div className="text-center mt-12 max-w-md mx-auto bg-white p-8 rounded-2xl shadow-sm border border-gray-200/80">
        <h1 className="text-3xl font-extrabold text-red-600">404</h1>
        <h2 className="text-xl font-bold text-gray-900 mt-2">
          Cliente no encontrado
        </h2>
        <p className="text-sm text-gray-500 mt-2">
          El cliente que estás buscando no existe o fue eliminado.
        </p>
        <button
          type="button"
          className="mt-6 w-full bg-blue-600 text-white px-4 py-2.5 rounded-lg hover:bg-blue-700 text-sm font-semibold shadow-sm transition cursor-pointer"
          onClick={() => router.push("/cliente")}
        >
          Volver a la lista de clientes
        </button>
      </div>
    );
  }

  const isSafeHttpUrl =
    cliente.link_comprobante &&
    /^https?:\/\//i.test(cliente.link_comprobante);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white shadow-sm rounded-2xl p-6 border border-gray-200/80 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100 mb-2">
            Cliente #{cliente.id}
          </span>
          <h1 className="text-2xl font-bold text-gray-900">
            {cliente.nombre_completo}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href={`/cliente/${cliente.id}/editar`}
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-gray-800 border-b border-gray-100 pb-2">
            Información Personal
          </h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                Teléfono
              </dt>
              <dd className="text-gray-900 font-medium mt-0.5">
                {cliente.nro_telefono || "N/A"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                Email
              </dt>
              <dd className="text-gray-900 font-medium mt-0.5">
                {cliente.email || "N/A"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                Dirección
              </dt>
              <dd className="text-gray-900 font-medium mt-0.5">
                {cliente.direccion || "N/A"}
              </dd>
            </div>
          </dl>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-gray-800 border-b border-gray-100 pb-2">
            Información Laboral
          </h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                Ocupación
              </dt>
              <dd className="text-gray-900 font-medium mt-0.5">
                {cliente.ocupacion || "N/A"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                Domicilio Laboral
              </dt>
              <dd className="text-gray-900 font-medium mt-0.5">
                {cliente.domicilio_laboral || "N/A"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-gray-400 uppercase tracking-wider">
                Comprobante
              </dt>
              <dd className="text-gray-900 font-medium mt-0.5 break-all">
                {isSafeHttpUrl ? (
                  <a
                    href={cliente.link_comprobante}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline"
                  >
                    Ver comprobante
                  </a>
                ) : (
                  cliente.link_comprobante || "N/A"
                )}
              </dd>
            </div>
          </dl>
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
                  Eliminar Cliente
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  ¿Estás seguro de que deseas eliminar a{" "}
                  <span className="font-semibold text-gray-900">
                    {cliente.nombre_completo}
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
                    onClick={deleteClient}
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
