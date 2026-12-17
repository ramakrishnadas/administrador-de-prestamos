"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { fetchPrestamoById, fetchClienteById, fetchAvalById, fetchPrestamoInversionistasByPrestamoId, fetchInversionistaById, fetchCronogramaById, formatDate, toTitleCaseWord, fetchTiposPrestamo, fetchPagosById, getDaysBetweenDateStrings, formatDateString } from "@/app/lib/helpers";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import DataTable from "react-data-table-component";
import { CronogramaPagos, TipoPrestamo } from "@/app/lib/defintions";
import PaymentModal from "@/app/components/PaymentModal";

export default function PrestamoViewPage() {
  const { id } = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false); // Loan deletion modal
  const [showPaymentModal, setShowPaymentModal] = useState<[boolean, CronogramaPagos | null]>([false, null]);
  const [showDeletePaymentModal, setShowDeletePaymentModal] = useState<[boolean, CronogramaPagos | null]>([false, null]);
  const [success, setSuccess] = useState<string | null>(null); // Loan success state
  const [actionStatus, setActionStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null); // Toast status

  const { data: prestamo, isLoading: isLoadingPrestamo } = useQuery({ queryKey: [ "prestamo", id ], queryFn: () => fetchPrestamoById(String(id)), enabled: !!id });
  const { data: tiposPrestamo, isLoading: isLoadingTipoPrestamo } = useQuery({ queryKey: [ "tipo_prestamo" ], queryFn: fetchTiposPrestamo });
  const { data: cliente, isLoading: isLoadingCliente } = useQuery({ queryKey: [ "cliente", id ], queryFn: () => fetchClienteById(String(prestamo?.id_cliente)), enabled: !!prestamo?.id_cliente });
  const { data: aval, isLoading: isLoadingAval } = useQuery({ queryKey: [ "aval", id ], queryFn: () => fetchAvalById(String(prestamo?.id_aval)), enabled: !!prestamo?.id_aval });
  const { data: prestamoInversionistas, isLoading: isLoadingPrestamoInversionistas } = useQuery({ queryKey: [ "prestamo-inversionista", id ], queryFn: () => fetchPrestamoInversionistasByPrestamoId(String(id))});
  const { data: cronogramaPagos, isLoading: isLoadingCronograma } = useQuery({ queryKey: [ "cronograma-pagos", id ], queryFn: () => fetchCronogramaById(String(id)), enabled: !!id });
  const { data: pagos, isLoading: isLoadingPagos } = useQuery({ queryKey: [ "pago", id ], queryFn: () => fetchPagosById(String(id)), enabled: !!id })

  const inversionistaIds = prestamoInversionistas?.map( pi => pi.id_inversionista ) || [];

  const tipoPrestamo = tiposPrestamo?.find( (tipo: TipoPrestamo) => tipo.id === prestamo?.id_tipo_prestamo)?.nombre;

  const inversionistaQueries = useQueries({
    queries: inversionistaIds.map( id => ({
      queryKey: [ "inversionista", id ],
      queryFn: () => fetchInversionistaById(String(id)),
      enabled: !!id
    }))
  })

  const isLoadingInversionistas = inversionistaQueries.some(q => q.isLoading);
  const inversionistas = inversionistaQueries.map(q => q.data);

  const nombresInversionistas = inversionistas.map( inversionista => inversionista?.nombre_completo).filter(Boolean).join(", ");

  // Metodo para eliminar el préstamo completo
  async function deletePrestamo() {
    const id_prestamo = id;
    
    if (!id_prestamo) {
        console.error('ID is undefined or null');
        return;
    }
    try {
      const res = await fetch(`/api/eliminar-prestamo/${id_prestamo}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Error al eliminar préstamo");

      setSuccess("Préstamo eliminado exitosamente.");
      setTimeout(() => router.push("/prestamo"), 1500);
    } catch (error) {
      console.error(error);
    }
  }

  // Metodo para eliminar un pago específico
  async function deletePago(idPago: number) {
    try {
      const res = await fetch(`/api/pago/${idPago}`, { method: "DELETE" });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Error al eliminar pago");
      }

      await queryClient.invalidateQueries({ queryKey: ['prestamo', id] });
      await queryClient.invalidateQueries({ queryKey: ['pago', id] });
      await queryClient.invalidateQueries({ queryKey: ['cronograma-pagos', id] });

      setActionStatus({ type: 'success', message: "Pago eliminado y balance del préstamo restaurado exitosamente." });
      setTimeout(() => setActionStatus(null), 3000);
    } catch (error) {
      console.error(error);
      setActionStatus({ type: 'error', message: error instanceof Error ? error.message : "Error al eliminar el pago" });
      setTimeout(() => setActionStatus(null), 3000);
    }
  }

  if (isLoadingPrestamo || isLoadingCliente || isLoadingAval || isLoadingPrestamoInversionistas || inversionistaQueries.some(q => q.isLoading) || isLoadingTipoPrestamo || isLoadingCronograma || isLoadingPagos) 
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
          <div className="flex flex-col items-center gap-2">
            <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-gray-600 font-medium mt-2">Cargando detalles...</p>
          </div>
      </div>
    );

  if (!prestamo) {
    return (
      <div className="text-center mt-20 max-w-md mx-auto bg-white p-8 rounded-2xl shadow-md border border-gray-150">
        <h1 className="text-3xl font-extrabold text-red-600">404</h1>
        <h2 className="text-xl font-bold text-gray-800 mt-2">Préstamo no encontrado</h2>
        <p className="text-gray-500 mt-2">El préstamo que estás buscando no existe o fue eliminado.</p>
        <button
          className="mt-6 w-full bg-indigo-600 text-white px-4 py-2.5 rounded-xl hover:bg-indigo-700 font-semibold shadow transition duration-200 cursor-pointer"
          onClick={() => router.push("/prestamo")}
        >
          Volver a la lista de préstamos
        </button>
      </div>
    );
  }

  // Calculate payment progress percentage
  const montoNum = parseFloat(prestamo.monto) || 0;
  const saldoNum = parseFloat(prestamo.saldo) || 0;
  const pagadoNum = Math.max(0, montoNum - saldoNum);
  const progressPercentage = montoNum > 0 ? Math.round((pagadoNum / montoNum) * 100) : 0;

  const columns = [
    { name: "Pago No.", selector: (row: CronogramaPagos) => row.numero_cuota, sortable: true, width: "100px" },
    { name: 'Saldo Capital', selector: (row: CronogramaPagos) => row.saldo_capital_inicial,
          sortable: true,
          format: (row: CronogramaPagos) => 
            new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(parseFloat(row.saldo_capital_inicial)),
          sortFunction: (a: CronogramaPagos, b: CronogramaPagos) => parseFloat(a.saldo_capital_inicial) - parseFloat(b.saldo_capital_inicial)
    },
    { name: 'Pago Capital', selector: (row: CronogramaPagos) => row.pago_capital,
          sortable: true,
          format: (row: CronogramaPagos) => 
            new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(parseFloat(row.pago_capital)),
          sortFunction: (a: CronogramaPagos, b: CronogramaPagos) => parseFloat(a.pago_capital) - parseFloat(b.pago_capital)
    },
    { name: 'Pago Intereses', selector: (row: CronogramaPagos) => row.pago_interes,
          sortable: true,
          format: (row: CronogramaPagos) => 
            new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(parseFloat(row.pago_interes)),
          sortFunction: (a: CronogramaPagos, b: CronogramaPagos) => parseFloat(a.pago_interes) - parseFloat(b.pago_interes)
    },
    { name: 'Monto de Pago', selector: (row: CronogramaPagos) => row.monto_cuota,
          sortable: true,
          format: (row: CronogramaPagos) => 
            new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(parseFloat(row.monto_cuota)),
          sortFunction: (a: CronogramaPagos, b: CronogramaPagos) => parseFloat(a.monto_cuota) - parseFloat(b.monto_cuota)
    },
    { name: 'Saldo Capital Restante', selector: (row: CronogramaPagos) => row.saldo_capital_final,
          sortable: true,
          format: (row: CronogramaPagos) => 
            new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(parseFloat(row.saldo_capital_final)),
          sortFunction: (a: CronogramaPagos, b: CronogramaPagos) => parseFloat(a.saldo_capital_final) - parseFloat(b.saldo_capital_final) 
    },
    { name: "Fecha Límite", selector: (row: CronogramaPagos) => formatDateString(row.fecha_limite) },
    { 
      name: "Estado", 
      selector: (row: CronogramaPagos) => toTitleCaseWord(row.estado),
      cell: (row: CronogramaPagos) => {
        const isPagado = row.estado === "pagado";
        const isCancelado = row.estado === "cancelado";
        return (
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
            isPagado ? 'bg-green-100 text-green-800' :
            isCancelado ? 'bg-gray-150 text-gray-800' : 'bg-blue-100 text-blue-800'
          }`}>
            {toTitleCaseWord(row.estado)}
          </span>
        )
      }
    },
    { name: "Fecha de Pago", selector: (row: CronogramaPagos) => {
        const idPago = row.id_pago;
        const pago = pagos?.find( pago => pago.id === idPago);
        const fechaPago = pago ? pago?.fecha : "";
        return formatDateString(fechaPago);
      } 
    },
    {
        name: "Acciones",
        width: "160px",
        cell: (row: CronogramaPagos) => {
          if (row.estado === "pagado") {
            return (
              <button
                onClick={() => setShowDeletePaymentModal([true, row])}
                className="bg-red-50 hover:bg-red-100 text-red-600 hover:text-red-700 font-semibold py-1.5 px-3 rounded-lg text-xs cursor-pointer border border-red-200 transition duration-150 shadow-sm"
              >
                Eliminar Pago
              </button>
            );
          }
          if (row.estado === "cancelado") {
            return null;
          }
          return (
            <button
              onClick={() => setShowPaymentModal([true, row])}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-1.5 px-3 rounded-lg text-xs cursor-pointer transition duration-150 shadow-sm"
            >
              Registrar Pago
            </button>
          )
        },
    },
  ];

  const conditionalRowStyles = [
    {
        when: (row: CronogramaPagos) => {
            const idPago = row.id_pago;
            const pago = pagos?.find(pago => pago.id === idPago);
            const fechaPagoStr = pago?.fecha;
            return !fechaPagoStr;
        },
        style: {
            backgroundColor: 'inherit',
        }
    },
    {
        when: (row: CronogramaPagos) => {
            const idPago = row.id_pago;
            const pago = pagos?.find(pago => pago.id === idPago);
            const fechaPagoStr = pago?.fecha;
            
            if (!fechaPagoStr) return false;
            
            const fechaLimite = formatDateString(row.fecha_limite);
            const fechaPago = formatDateString(fechaPagoStr);
            const daysDifference = getDaysBetweenDateStrings(fechaLimite, fechaPago);
            
            return daysDifference > 5;
        },
        style: {
            backgroundColor: '#fc9786',
            color: '#1f2937',
            fontWeight: '500',
        }
    },
    {
        when: (row: CronogramaPagos) => {
            const idPago = row.id_pago;
            const pago = pagos?.find(pago => pago.id === idPago);
            const fechaPagoStr = pago?.fecha;
            
            if (!fechaPagoStr) return false;
            
            const fechaLimite = formatDateString(row.fecha_limite);
            const fechaPago = formatDateString(fechaPagoStr);
            const daysDifference = getDaysBetweenDateStrings(fechaLimite, fechaPago);
            
            return daysDifference >= 1 && daysDifference <= 5;
        },
        style: {
            backgroundColor: '#F3F57F',
            color: '#1f2937',
            fontWeight: '500',
        }
    },
    {
        when: (row: CronogramaPagos) => {
            const idPago = row.id_pago;
            const pago = pagos?.find(pago => pago.id === idPago);
            const fechaPagoStr = pago?.fecha;
            
            if (!fechaPagoStr) return false;
            
            const fechaLimite = formatDateString(row.fecha_limite);
            const fechaPago = formatDateString(fechaPagoStr);
            const daysDifference = getDaysBetweenDateStrings(fechaLimite, fechaPago);
            
            return daysDifference < 1;
        },
        style: {
            backgroundColor: '#88F78A',
            color: '#1f2937',
            fontWeight: '500',
        }
    },
  ];

  return (
    <>
      {/* Toast Notification Banner */}
      {actionStatus && (
        <div className={`fixed top-6 right-6 z-50 p-4 rounded-xl shadow-lg border max-w-sm transition-all duration-300 flex items-center gap-3 animate-fade-in ${
          actionStatus.type === 'success' 
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
            : 'bg-red-50 border-red-200 text-red-800'
        }`}>
          <div className={`w-2 h-2 rounded-full ${actionStatus.type === 'success' ? 'bg-emerald-500' : 'bg-red-500'}`}></div>
          <span className="text-sm font-semibold">{actionStatus.message}</span>
        </div>
      )}

      <div className="min-h-screen bg-gray-50/50 p-6 md:p-8 font-sans">
        <div className="max-w-7xl mx-auto space-y-6">
          
          {/* Header Card */}
          <div className="bg-white shadow-sm rounded-2xl p-6 border border-gray-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="bg-indigo-50 text-indigo-700 p-2.5 rounded-xl font-bold text-sm tracking-wide">
                PRÉSTAMO
              </div>
              <h1 className="text-2xl font-extrabold text-gray-800">
                ID: {prestamo.id}
              </h1>
            </div>
            <button
              className="bg-red-50 hover:bg-red-100 text-red-600 hover:text-red-700 border border-red-200 font-semibold px-5 py-2.5 rounded-xl transition duration-150 cursor-pointer whitespace-nowrap text-sm shadow-sm"
              onClick={() => setShowModal(true)}
            >
              Eliminar Préstamo
            </button>
          </div>

          {/* Metric Dashboard Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            
            {/* Monto Original */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">Monto Original</span>
                <span className="text-2xl font-extrabold text-gray-800">
                  {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(parseFloat(prestamo.monto))}
                </span>
              </div>
              <div className="p-3 bg-emerald-50 rounded-xl">
                <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>

            {/* Saldo Restante with Progress Bar */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm flex flex-col justify-between">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">Saldo Restante</span>
                  <span className="text-2xl font-extrabold text-gray-800">
                    {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(parseFloat(prestamo.saldo))}
                  </span>
                </div>
                <div className="p-3 bg-amber-50 rounded-xl">
                  <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                  </svg>
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs font-semibold text-gray-500 mb-1">
                  <span>Progreso de Pago</span>
                  <span>{progressPercentage}%</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                  <div 
                    className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500" 
                    style={{ width: `${progressPercentage}%` }}
                  ></div>
                </div>
              </div>
            </div>

            {/* Tasa de Interés */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">Tasa de Interés</span>
                <span className="text-2xl font-extrabold text-gray-800">
                  {Math.round(parseFloat(prestamo.tasa_interes) * 100)}%
                </span>
              </div>
              <div className="p-3 bg-indigo-50 rounded-xl">
                <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
              </div>
            </div>

            {/* Tipo de Préstamo */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">Tipo de Préstamo</span>
                <span className="text-xl font-extrabold text-gray-800">
                  {tipoPrestamo ?? "N/A"}
                </span>
              </div>
              <div className="p-3 bg-sky-50 rounded-xl">
                <svg className="w-6 h-6 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
            </div>

          </div>

          {/* Associated Entities Information */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Cliente */}
            {cliente && (
              <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm flex items-start gap-4">
                <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl mt-1">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <div>
                  <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">Cliente</span>
                  <p className="text-base font-bold text-gray-800">{cliente.nombre_completo}</p>
                  <p className="text-sm text-gray-500 mt-1">{cliente.nro_telefono}</p>
                  <p className="text-sm text-gray-500">{cliente.email}</p>
                </div>
              </div>
            )}

            {/* Inversionistas */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm flex items-start gap-4">
              <div className="p-3 bg-sky-50 text-sky-600 rounded-xl mt-1">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">Inversionistas</span>
                <p className="text-base font-bold text-gray-800 break-words leading-snug">
                  {nombresInversionistas || "No especificado"}
                </p>
              </div>
            </div>

            {/* Aval */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm flex items-start gap-4">
              <div className="p-3 bg-violet-50 text-violet-600 rounded-xl mt-1">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <div>
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">Aval</span>
                {aval ? (
                  <>
                    <p className="text-base font-bold text-gray-800">{aval.nombre_completo}</p>
                    <p className="text-sm text-gray-500 mt-1">{aval.nro_telefono}</p>
                  </>
                ) : (
                  <p className="text-sm italic text-gray-400 mt-1">Sin aval asignado</p>
                )}
              </div>
            </div>

          </div>

          {/* Payment Schedule Section */}
          {cronogramaPagos && (
            <div className="bg-white shadow-sm rounded-2xl p-6 border border-gray-100">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <h2 className="text-xl font-bold text-gray-800">Cronograma de Pagos</h2>
                
                {/* Modern Badges Legend */}
                <div className="flex flex-wrap gap-3 items-center text-xs font-semibold text-gray-600">
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white shadow-xs">
                    <div className="w-3.5 h-3.5 rounded border border-gray-300"></div>
                    <span>Pendiente</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-green-200 bg-green-50/50 shadow-xs">
                    <div className="w-3.5 h-3.5 rounded" style={{ backgroundColor: '#88F78A', border: '1px solid #7be37e' }}></div>
                    <span>A tiempo o anticipado</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-yellow-200 bg-yellow-50/50 shadow-xs">
                    <div className="w-3.5 h-3.5 rounded" style={{ backgroundColor: '#F3F57F', border: '1px solid #dadc72' }}></div>
                    <span>1-5 días retraso</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50/50 shadow-xs">
                    <div className="w-3.5 h-3.5 rounded" style={{ backgroundColor: '#fc9786', border: '1px solid #e38879' }}></div>
                    <span>Más de 6 días retraso</span>
                  </div>
                </div>
              </div>

              {/* Data Table */}
              <div className="overflow-hidden border border-gray-100 rounded-xl">
                <DataTable
                  columns={columns}
                  data={cronogramaPagos}
                  pagination
                  paginationPerPage={15}
                  dense
                  striped
                  responsive
                  conditionalRowStyles={conditionalRowStyles}
                />
              </div>
            </div>
          )}
          
        </div>
      </div>

      {/* Delete Loan Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs">
          <div className="bg-white p-6 rounded-2xl shadow-xl w-full max-w-sm border border-gray-100 mx-4">
            {success ? (
                <div className="flex flex-col items-center py-4 text-center">
                  <div className="w-12 h-12 bg-green-50 rounded-full flex items-center justify-center text-green-500 mb-3">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <p className="text-green-600 font-bold text-lg">{success}</p>
                </div>
              ) : (
                <>
                  <h3 className="text-lg font-bold text-gray-800 text-center mb-2">¿Eliminar Préstamo?</h3>
                  <p className="mb-6 text-sm text-gray-500 text-center leading-relaxed">
                    Esta acción es irreversible y eliminará todos los registros asociados a este préstamo de forma permanente.
                  </p>
                  <div className="flex justify-center space-x-3">
                    <button
                      className="bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-2 rounded-xl text-sm transition shadow-sm cursor-pointer"
                      onClick={deletePrestamo}
                    >
                      Sí, eliminar
                    </button>
                    <button
                      className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold px-4 py-2 rounded-xl text-sm transition cursor-pointer"
                      onClick={() => setShowModal(false)}
                    >
                      Cancelar
                    </button>
                  </div>
                </>
              )}
          </div>
        </div>
      )}

      {/* Delete Payment Modal */}
      {showDeletePaymentModal[0] && showDeletePaymentModal[1] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs">
          <div className="bg-white p-6 rounded-2xl shadow-xl w-full max-w-sm border border-gray-100 mx-4">
            <h3 className="text-lg font-bold text-gray-800 text-center mb-2">¿Eliminar Pago?</h3>
            <p className="mb-6 text-sm text-gray-500 text-center leading-relaxed">
              ¿Estás seguro de que deseas eliminar el pago registrado para la cuota #{showDeletePaymentModal[1].numero_cuota}? Se restaurará el balance original de la deuda.
            </p>
            <div className="flex justify-center space-x-3">
              <button
                className="bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-2 rounded-xl text-sm transition shadow-sm cursor-pointer"
                onClick={async () => {
                  const paymentRow = showDeletePaymentModal[1];
                  setShowDeletePaymentModal([false, null]);
                  if (paymentRow?.id_pago) {
                    await deletePago(paymentRow.id_pago);
                  }
                }}
              >
                Sí, eliminar pago
              </button>
              <button
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold px-4 py-2 rounded-xl text-sm transition cursor-pointer"
                onClick={() => setShowDeletePaymentModal([false, null])}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    
      {/* Payment Modal */}
      <PaymentModal
        isOpen={showPaymentModal[0]}
        onClose={() => setShowPaymentModal([false, null])}
        rowData={showPaymentModal[1]}
        loanType={tipoPrestamo}
        onSave={async (pago) => {
          try {
            await queryClient.invalidateQueries({ queryKey: ['prestamo', id] });
            await queryClient.invalidateQueries({ queryKey: ['pago', id] });
            await queryClient.invalidateQueries({ queryKey: ['cronograma-pagos', id] });
            
            setActionStatus({ type: 'success', message: 'Pago registrado exitosamente.' });
            setTimeout(() => setActionStatus(null), 3000);
          } catch (error) {
            console.error('Error invalidating queries:', error);
          }
        }}
      />
    </>
  );
}


