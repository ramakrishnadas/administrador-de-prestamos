"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { fetchClienteById } from "../lib/helpers"
import { Cliente } from "../lib/defintions";

type ClienteFormProps = {
  onSave?: (cliente: Cliente) => void;
  onCancel?: () => void;
  id?: string;
};

export default function ClienteForm({ 
  onSave,
  onCancel,
  id,
}: ClienteFormProps) {

  const [formData, setFormData] = useState({
    nombre_completo: "",
    nro_telefono: "",
    direccion: "",
    email: "",
    ocupacion: "",
    domicilio_laboral: "",
    link_comprobante: "",
  });

  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      fetchClienteById(id)
        .then((data) => {
          if (!data) {
            setError("Cliente no encontrado.");
            return;
          }
          setFormData({
            nombre_completo: data.nombre_completo ?? "",
            nro_telefono: data.nro_telefono ?? "",
            direccion: data.direccion ?? "",
            email: data.email ?? "",
            ocupacion: data.ocupacion ?? "",
            domicilio_laboral: data.domicilio_laboral ?? "",
            link_comprobante: data.link_comprobante ?? "",
          });
        })
        .catch((err) => {
          console.error(err);
          setError("Error al obtener datos del cliente.")
        });
    }
  }, [id]);
  

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" && e.target instanceof HTMLInputElement ? e.target.checked : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      // Prepare data for API: Convert empty strings to null
      const dataToSubmit = {
        ...formData,
        email: formData.email?.trim() === "" ? null : formData.email?.trim(),
      };


      const method = id ? "PUT" : "POST";
      const response = await fetch(
        id ? `/api/cliente/${id}` : "/api/cliente",
        {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(dataToSubmit),
        }
      );

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Error guardando al cliente");

      setSuccess(id ? "Cliente modificado exitosamente" : "Cliente creado exitosamente");

      // ✅ Call onSave if it's present (used in modal)
      if (onSave) {
        onSave(result as Cliente);
      } else {
        // ✅ Otherwise, redirect (used in standalone page)
        setTimeout(() => {
          router.push("/cliente");
        }, 1500);
      }

    } catch (err: unknown) {
      // Check if the error is an instance of Error
      if (err instanceof Error) {
        setError(err.message || "Ocurrió un error");
      } else {
        setError("Ocurrió un error desconocido");
      }
    } finally {
      setLoading(false);
    }


  };

  return (
    <div
      className={
        onCancel
          ? "w-full"
          : "bg-white shadow-sm border border-gray-200/80 rounded-2xl p-6 lg:p-8 max-w-4xl mx-auto"
      }
    >
      <h2 className="text-2xl font-bold mb-6 text-gray-900 border-b border-gray-200 pb-4">
        {id ? "Editar Cliente" : "Registrar Cliente"}
      </h2>
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm mb-4">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm mb-4">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {/* Tarjeta 1: Información Personal */}
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <h3 className="text-lg font-semibold text-gray-800 border-b border-gray-100 pb-2 mb-2">
              Información Personal
            </h3>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nombre Completo
              </label>
              <input
                type="text"
                name="nombre_completo"
                value={formData.nombre_completo}
                onChange={handleChange}
                required
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Número de Teléfono
              </label>
              <input
                type="text"
                name="nro_telefono"
                value={formData.nro_telefono}
                onChange={handleChange}
                required
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Dirección
              </label>
              <input
                type="text"
                name="direccion"
                value={formData.direccion}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
              />
            </div>
          </div>

          {/* Tarjeta 2: Información Laboral y Documentos */}
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <h3 className="text-lg font-semibold text-gray-800 border-b border-gray-100 pb-2 mb-2">
              Información Laboral
            </h3>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Ocupación
              </label>
              <input
                type="text"
                name="ocupacion"
                value={formData.ocupacion}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Domicilio Laboral
              </label>
              <input
                type="text"
                name="domicilio_laboral"
                value={formData.domicilio_laboral}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Recibo de Nómina/Estado de Cuenta Bancario (en proceso)
              </label>
              <input
                type="file"
                name="link_comprobante"
                value={formData.link_comprobante}
                onChange={handleChange}
                readOnly
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-gray-500 bg-gray-50 cursor-not-allowed text-sm focus:outline-none file:mr-3 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-medium file:bg-gray-100 file:text-gray-500"
              />
            </div>
          </div>
        </div>

        {/* Acciones principales */}
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-6 border-t border-gray-200">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-semibold transition-colors cursor-pointer"
            >
              Cancelar
            </button>
          )}
          <button
            type="submit"
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-md shadow-blue-500/10 hover:shadow-lg hover:shadow-blue-500/20 active:scale-98 disabled:bg-gray-300 disabled:shadow-none disabled:cursor-not-allowed cursor-pointer"
            disabled={loading}
          >
            {loading ? "Guardando..." : id ? "Guardar Cambios" : "Registrar"}
          </button>
        </div>
      </form>
    </div>
  );
}
