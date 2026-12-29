"use client";

import React, { useState } from "react";
import DataTable from "react-data-table-component";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { Usuario } from "../lib/defintions";
import { fetchUsuarios, formatDateString } from "../lib/helpers";
import FilterComponent from "../components/FilterComponent";
import MobileCardList from "../components/MobileCardList";
import {
  dataTableCustomStyles,
  DEFAULT_ROWS_PER_PAGE,
  PAGINATION_ROWS_OPTIONS,
  paginationComponentOptions,
} from "../lib/tableStyles";

export default function UsuariosPage() {
  const { data: session } = useSession();
  const currentEmail = session?.user?.email?.trim().toLowerCase() ?? "";
  const queryClient = useQueryClient();

  const [filterText, setFilterText] = useState("");
  const [resetPaginationToggle, setResetPaginationToggle] = useState(false);

  // Create / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<Usuario | null>(null);
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete modal state
  const [userToDelete, setUserToDelete] = useState<Usuario | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const {
    data: usuarios = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["usuario"],
    queryFn: fetchUsuarios,
  });

  const handleClear = () => {
    if (filterText) {
      setResetPaginationToggle(!resetPaginationToggle);
      setFilterText("");
    }
  };

  const openCreateModal = () => {
    setEditingUser(null);
    setNombre("");
    setEmail("");
    setPassword("");
    setConfirmPassword("");
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (user: Usuario) => {
    setEditingUser(user);
    setNombre(user.nombre_completo);
    setEmail(user.email);
    setPassword("");
    setConfirmPassword("");
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError(null);

    if (!nombre.trim() || !email.trim()) {
      setFormError("Nombre completo y correo electrónico son obligatorios.");
      return;
    }

    if (!editingUser && password.length < 6) {
      setFormError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    if (password && password.length < 6) {
      setFormError("La nueva contraseña debe tener al menos 6 caracteres.");
      return;
    }

    if (password !== confirmPassword) {
      setFormError("Las contraseñas no coinciden.");
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, string> = {
        nombre_completo: nombre.trim(),
        email: email.trim(),
      };
      if (password) {
        payload.password = password;
      }

      const res = await fetch(
        editingUser ? `/api/usuario/${editingUser.id}` : "/api/usuario",
        {
          method: editingUser ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "Error al guardar usuario");
      }

      await queryClient.invalidateQueries({ queryKey: ["usuario"] });
      await queryClient.invalidateQueries({ queryKey: ["actividad"] });
      setFormOpen(false);
      setBanner({
        type: "success",
        text: editingUser
          ? "Usuario actualizado exitosamente."
          : "Usuario creado exitosamente.",
      });
      setTimeout(() => setBanner(null), 3500);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!userToDelete || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/usuario/${userToDelete.id}`, {
        method: "DELETE",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "Error al eliminar usuario");
      }

      await queryClient.invalidateQueries({ queryKey: ["usuario"] });
      await queryClient.invalidateQueries({ queryKey: ["actividad"] });
      setUserToDelete(null);
      setBanner({
        type: "success",
        text: "Usuario eliminado exitosamente.",
      });
      setTimeout(() => setBanner(null), 3500);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setDeleting(false);
    }
  };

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
            Error al cargar los usuarios.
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

  const filteredItems = usuarios.filter((u) => {
    const q = filterText.trim().toLowerCase();
    if (!q) return true;
    return (
      u.nombre_completo.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  const columns = [
    {
      name: "ID",
      selector: (row: Usuario) => row.id,
      width: "75px",
      sortable: true,
      id: "id",
    },
    {
      name: "Nombre Completo",
      minwidth: "200px",
      grow: 2,
      sortable: true,
      selector: (row: Usuario) => row.nombre_completo,
      cell: (row: Usuario) => {
        const isCurrent = row.email.trim().toLowerCase() === currentEmail;
        return (
          <div className="flex items-center gap-2 py-1 min-w-0">
            <span className="font-semibold text-gray-900 truncate">
              {row.nombre_completo}
            </span>
            {isCurrent && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap">
                Sesión actual
              </span>
            )}
          </div>
        );
      },
    },
    {
      name: "Correo Electrónico",
      selector: (row: Usuario) => row.email,
      minwidth: "220px",
      grow: 2,
    },
    {
      name: "Creado",
      selector: (row: Usuario) => formatDateString(row.created_at) || "—",
      width: "120px",
    },
    {
      name: "Acciones",
      minwidth: "165px",
      width: "165px",
      cell: (row: Usuario) => {
        const isCurrent = row.email.trim().toLowerCase() === currentEmail;
        return (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openEditModal(row)}
              className="whitespace-nowrap text-blue-600 hover:bg-blue-50 px-2.5 py-1 rounded-md text-sm font-medium transition-colors cursor-pointer"
            >
              Editar
            </button>
            <button
              type="button"
              disabled={isCurrent}
              title={
                isCurrent
                  ? "No puedes eliminar tu propia cuenta activa"
                  : "Eliminar usuario"
              }
              onClick={() => {
                setDeleteError(null);
                setUserToDelete(row);
              }}
              className="whitespace-nowrap text-red-600 hover:bg-red-50 px-2.5 py-1 rounded-md text-sm font-medium transition-colors cursor-pointer disabled:text-gray-300 disabled:hover:bg-transparent disabled:cursor-not-allowed"
            >
              Eliminar
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Usuarios</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Administra las cuentas con acceso al sistema. Todas las acciones
            quedan registradas en la bitácora de actividad.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-sm shadow-blue-500/20 hover:shadow-md hover:shadow-blue-500/25 active:scale-98 cursor-pointer"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 4v16m8-8H4"
            />
          </svg>
          Registrar Usuario
        </button>
      </div>

      {banner && (
        <div
          className={`px-4 py-3 rounded-xl text-sm border ${banner.type === "success"
              ? "bg-green-50 border-green-200 text-green-700"
              : "bg-red-50 border-red-200 text-red-700"
            }`}
        >
          {banner.text}
        </div>
      )}

      <div className="bg-white border border-gray-200/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span className="text-sm text-gray-500">
            {filteredItems.length}{" "}
            {filteredItems.length === 1 ? "usuario" : "usuarios"}
          </span>
          <FilterComponent
            onFilter={(e) => setFilterText(e.target.value)}
            onClear={handleClear}
            filterText={filterText}
            placeholder="Filtrar por nombre o correo..."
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
            highlightOnHover
            striped
            defaultSortFieldId="id"
            defaultSortAsc={true}
            noDataComponent={
              <div className="py-8 text-sm text-gray-500">
                No hay usuarios para mostrar.
              </div>
            }
          />
        </div>

        <MobileCardList
          items={filteredItems}
          getKey={(row) => row.id}
          resetKey={`${filterText}-${resetPaginationToggle}`}
          emptyMessage="No hay usuarios para mostrar."
          renderCard={(row) => {
            const isCurrent = row.email.trim().toLowerCase() === currentEmail;
            return (
              <div className="bg-white border border-gray-200/80 rounded-2xl p-4 shadow-xs space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-900 truncate">
                      {row.nombre_completo}
                    </p>
                    <p className="text-xs text-gray-500 truncate mt-0.5">
                      {row.email}
                    </p>
                  </div>
                  {isCurrent && (
                    <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                      Sesión actual
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-gray-100 text-xs">
                  <span className="text-gray-400">
                    Creado: {formatDateString(row.created_at) || "—"}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(row)}
                      className="text-blue-600 hover:bg-blue-50 px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={isCurrent}
                      onClick={() => {
                        setDeleteError(null);
                        setUserToDelete(row);
                      }}
                      className="text-red-600 hover:bg-red-50 px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer disabled:text-gray-300 disabled:hover:bg-transparent disabled:cursor-not-allowed"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              </div>
            );
          }}
        />
      </div>

      {/* Create / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md p-4">
          <div className="bg-white border border-gray-200/80 rounded-2xl shadow-xl w-full max-w-md p-6 lg:p-7">
            <div className="flex items-center justify-between border-b border-gray-200 pb-4 mb-5">
              <h2 className="text-xl font-bold text-gray-900">
                {editingUser ? "Editar Usuario" : "Registrar Usuario"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                disabled={saving}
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

            {formError && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm mb-4">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nombre Completo
                </label>
                <input
                  type="text"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. María González"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Correo Electrónico
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@empresa.com"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {editingUser ? "Nueva Contraseña (opcional)" : "Contraseña"}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    editingUser
                      ? "Dejar vacío para mantener la actual"
                      : "Mínimo 6 caracteres"
                  }
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              {(password.length > 0 || !editingUser) && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Confirmar Contraseña
                  </label>
                  <input
                    type="password"
                    required={!editingUser || password.length > 0}
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repite la contraseña"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  disabled={saving}
                  className="px-5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-semibold transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-sm cursor-pointer disabled:bg-gray-300"
                >
                  {saving
                    ? "Guardando..."
                    : editingUser
                      ? "Guardar Cambios"
                      : "Crear Usuario"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {userToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md p-4">
          <div className="bg-white border border-gray-200/80 p-6 rounded-2xl shadow-xl w-full max-w-md">
            <h3 className="text-lg font-bold text-gray-900 mb-2">
              Eliminar Usuario
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              ¿Estás seguro de que deseas eliminar a{" "}
              <span className="font-semibold text-gray-900">
                {userToDelete.nombre_completo}
              </span>{" "}
              ({userToDelete.email})? El historial en la bitácora de actividad
              se conservará.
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
                onClick={() => setUserToDelete(null)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition-colors shadow-sm cursor-pointer disabled:bg-gray-300"
              >
                {deleting ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
