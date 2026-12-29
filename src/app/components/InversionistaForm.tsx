"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { fetchInversionistaById, formatDateInput } from "../lib/helpers";
import { Inversionista } from "../lib/defintions";

type InversionistaFormProps = {
  onSave?: (inversionista: Inversionista) => void;
  onCancel?: () => void;
  id?: string;
};

export default function InversionistaForm({ 
  onSave,
  onCancel,
  id,
}: InversionistaFormProps) {

  const [formData, setFormData] = useState({
    nombre_completo: "",
    email: "",
    fecha_registro: format(new Date(), "yyyy-MM-dd"),
    saldo: "0",
  });

  const router = useRouter();
  const queryClient = useQueryClient();
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!id) return;
    let active = true;

    fetchInversionistaById(id)
      .then((data) => {
        if (!active) return;
        if (!data) {
          setError("Inversionista no encontrado.");
          return;
        }
        setFormData({
          nombre_completo: data.nombre_completo ?? "",
          email: data.email ?? "",
          fecha_registro: formatDateInput(data.fecha_registro),
          saldo: data.saldo != null ? String(data.saldo) : "0",
        });
      })
      .catch((err) => {
        if (!active) return;
        console.error(err);
        setError("Error al obtener datos del inversionista.");
      });

    return () => {
      active = false;
    };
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
    if (loading || submitted) return;
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const dataToSubmit = {
        ...formData,
        email: formData.email?.trim() === "" ? null : formData.email?.trim(),
        saldo: formData.saldo.trim() === "" ? "0" : formData.saldo,
      };

      const method = id ? "PUT" : "POST";
      const response = await fetch(
        id ? `/api/inversionista/${id}` : "/api/inversionista",
        {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(dataToSubmit),
        }
      );

      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Error guardando al inversionista");

      await queryClient.invalidateQueries({ queryKey: ["inversionista"] });
      if (id) {
        await queryClient.invalidateQueries({ queryKey: ["inversionista", id] });
      }

      setSubmitted(true);
      setSuccess(id ? "Inversionista modificado exitosamente" : "Inversionista creado exitosamente");

      if (onSave) {
        onSave(result as Inversionista);
      } else {
        redirectTimerRef.current = setTimeout(() => {
          router.push("/inversionista");
        }, 1200);
      }
    } catch (err: unknown) {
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
          : "bg-white shadow-sm border border-gray-200/80 rounded-2xl p-6 lg:p-8 max-w-3xl mx-auto"
      }
    >
      <h2 className="text-2xl font-bold mb-6 text-gray-900 border-b border-gray-200 pb-4">
        {id ? "Editar Inversionista" : "Registrar Inversionista"}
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
          {/* Tarjeta 1: Datos del Inversionista */}
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <h3 className="text-lg font-semibold text-gray-800 border-b border-gray-100 pb-2 mb-2">
              Datos del Inversionista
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
          </div>

          {/* Tarjeta 2: Registro y Capital */}
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <h3 className="text-lg font-semibold text-gray-800 border-b border-gray-100 pb-2 mb-2">
              Registro y Capital
            </h3>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fecha de Registro
              </label>
              <input
                type="date"
                name="fecha_registro"
                value={formData.fecha_registro}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Saldo
              </label>
              <div className="relative rounded-lg shadow-sm">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <span className="text-gray-400 text-sm">$</span>
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  name="saldo"
                  value={formData.saldo}
                  onChange={handleChange}
                  placeholder="0.00"
                  className="w-full border border-gray-300 rounded-lg pl-7 pr-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                />
              </div>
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
            disabled={loading || submitted}
          >
            {loading ? "Guardando..." : id ? "Guardar Cambios" : "Registrar"}
          </button>
        </div>
      </form>
    </div>
  );
}
