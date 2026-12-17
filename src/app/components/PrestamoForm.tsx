"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { fetchAvales, fetchClientes, fetchIntermediarios, fetchPrestamoById, fetchTiposPrestamo, generateAmortizationSchedule, generateReditosSchedule, toTitleCaseWord } from "../lib/helpers"
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Aval, Cliente, Intermediario, TipoPrestamo, PrestamoInversionistaWithDetails, Prestamo, Result, Frequency, PaymentScheduleRow } from "../lib/defintions";
import { EntityModal } from "./EntityModal";
import ClienteForm from "./ClienteForm";
import { InversionistaEntryModal } from "./InversionistaEntryModal";
import IntermediarioForm from "./IntermediarioForm";
import AvalForm from "./AvalForm";
import DataTable from "react-data-table-component";
import { format } from 'date-fns';
import {
  dataTableCustomStyles,
  DEFAULT_ROWS_PER_PAGE,
  PAGINATION_ROWS_OPTIONS,
  paginationComponentOptions,
} from "../lib/tableStyles";

type PrestamoFormProps = {
  onSave?: (prestamo: Prestamo) => void;
  onCancel?: () => void;
  id?: string;
};

export default function PrestamoForm({
  onSave,
  id,
}: PrestamoFormProps) {
  const [montoInvertido, setMontoInvertido] = useState(0);
  const [formData, setFormData] = useState({
    id_cliente: "",
    id_tipo_prestamo: "",
    id_intermediario: "",
    id_aval: "",
    monto: String(montoInvertido),
    tasa_interes: "",
    periodicidad: "",
    plazo: 0,
    saldo: String(montoInvertido),
    fecha_inicio: format(new Date(), 'yyyy-MM-dd'),
    fecha_fin: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showClienteModal, setShowClienteModal] = useState(false);
  const [tempCliente, setTempCliente] = useState<Cliente | null>(null);
  const [selectedInversionistas, setSelectedInversionistas] = useState<PrestamoInversionistaWithDetails[]>([]);
  const [showInversionistaModal, setShowInversionistaModal] = useState(false);
  const [showIntermediarioModal, setShowIntermediarioModal] = useState(false);
  const [showPaymentScheduleModal, setShowPaymentScheduleModal] = useState(false);
  const [tempIntermediario, setTempIntermediario] = useState<Intermediario | null>(null);
  const [showAvalModal, setShowAvalModal] = useState(false);
  const [tempAval, setTempAval] = useState<Aval | null>(null);
  const [tipoPrestamoNombre, setTipoPrestamoNombre] = useState("");
  const [frequency, setFrequency] = useState<Frequency>("mensual");
  const [result, setResult] = useState<Result | null>(null);
  const [paymentSchedule, setPaymentSchedule] = useState<PaymentScheduleRow[]>([]);
  const [showSubmitButton, setShowSubmitButton] = useState(false);

  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: clientes } = useQuery({ queryKey: ["cliente"], queryFn: fetchClientes });
  const { data: tipos_prestamo } = useQuery({ queryKey: ["tipo_prestamo"], queryFn: fetchTiposPrestamo });
  const { data: intermediarios } = useQuery({ queryKey: ["intermediario"], queryFn: fetchIntermediarios });
  const { data: avales } = useQuery({ queryKey: ["aval"], queryFn: fetchAvales });

  const plazoOptions: Frequency[] = ["semanal", "quincenal", "mensual"];

  const generateSchedule = () => {
    const numericAmount = parseFloat(formData.monto);
    const numericRate = parseFloat(formData.tasa_interes);
    const numericTerm = formData.plazo;
    // const fechaInicio = new Date(formData.fecha_inicio);

    // ✅ FIX: Parse date as local timezone
    const [year, month, day] = formData.fecha_inicio.split('-').map(Number);
    const fechaInicio = new Date(year, month - 1, day, 12, 0, 0);

    console.log('Original fecha_inicio string:', formData.fecha_inicio);
    console.log('Parsed fechaInicio:', fechaInicio);
    console.log('Formatted for display:', format(fechaInicio, 'yyyy-MM-dd'));


    if (isNaN(numericAmount) || isNaN(numericRate) || isNaN(numericTerm)) return;

    if (tipoPrestamoNombre === "Financiamiento") {

      // ✅ CALCULAR CORRECTAMENTE según frecuencia
      let periodicRate: number;
      let totalPayments: number;

      switch (frequency) {
        case 'mensual':
          // Para mensual: tasa mensual = tasa anual / 12
          periodicRate = (numericRate / 100) / 12;
          totalPayments = numericTerm; // 12 meses = 12 pagos
          break;

        case 'quincenal':
          // Para quincenal: tasa quincenal = tasa anual / 24
          periodicRate = (numericRate / 100) / 24;
          totalPayments = numericTerm * 2; // 12 meses = 24 quincenas
          break;

        case 'semanal':
          // Para semanal: tasa semanal = tasa anual / 52
          periodicRate = (numericRate / 100) / 52;
          totalPayments = numericTerm * 4; // 12 meses ≈ 48 semanas
          break;
      }

      // Compound amortization payment formula
      const paymentPerPeriod =
        numericAmount *
        (periodicRate * Math.pow(1 + periodicRate, numericTerm)) /
        (Math.pow(1 + periodicRate, numericTerm) - 1);

      const totalToPay = paymentPerPeriod * numericTerm;

      setResult({
        totalToPay: totalToPay.toFixed(2),
        paymentPerPeriod: paymentPerPeriod.toFixed(2),
      });

      const schedule = generateAmortizationSchedule(
        numericAmount,
        numericRate,
        totalPayments,
        frequency,
        fechaInicio
      );
      setPaymentSchedule(schedule);
    } else if (tipoPrestamoNombre === "Reditos") {
      // Para Réditos, la tasa periódica se calcula de manera mensual (12 periodos al año)
      // ya que los pagos de interés son typically mensuales incluso si la frecuencia es diferente
      const periodicRate = (numericRate / 100); // Siempre mensual para cálculo de interés

      // Para Réditos, el "plazo" podría ser indefinido, así que proyectamos un número fijo de periodos
      const numberOfPeriodsToProject = numericTerm || 6; // Usar el plazo ingresado o 6 periodos por defecto

      // El pago periódico es solo el interés del periodo
      const paymentPerPeriod = numericAmount * periodicRate;

      const totalToPay = paymentPerPeriod * numberOfPeriodsToProject; // Esto es solo una proyección

      setResult({
        totalToPay: totalToPay.toFixed(2),
        paymentPerPeriod: paymentPerPeriod.toFixed(2),
      });

      const schedule = generateReditosSchedule(
        numericAmount,
        numericRate,
        numberOfPeriodsToProject,
        frequency,
        fechaInicio // Fecha de inicio (puedes ajustar esto según necesites)
      );
      setPaymentSchedule(schedule);
    } else {
      throw new Error('Tipo de préstamo no válido');
    }
  }

  useEffect(() => {
    setShowSubmitButton(prev => {
      if (prev) {
        return false;
      }
      return prev;
    });
  }, [formData]) // ✅ No need for showSubmitButton in dependencies

  useEffect(() => {
    const total = selectedInversionistas.reduce((sum, inv) => {
      return sum + parseFloat(inv.monto_invertido);
    }, 0);

    setMontoInvertido(total);
  }, [selectedInversionistas]);

  // Update formData when montoInvertido changes
  useEffect(() => {
    setFormData(prev => ({
      ...prev,
      monto: String(montoInvertido),
      saldo: String(montoInvertido), // Keep saldo in sync
    }));
  }, [montoInvertido]);

  useEffect(() => {
    if (id) {
      fetchPrestamoById(id)
        .then((data) => {
          if (!data) {
            setError("Préstamo no encontrado.");
            return;
          }

          const formattedDateInicio = data.fecha_inicio
            ? new Date(data.fecha_inicio).toISOString().split("T")[0]
            : "";

          const formattedDateFin = data.fecha_fin
            ? new Date(data.fecha_fin).toISOString().split("T")[0]
            : "";

          setFormData({
            id_cliente: String(data.id_cliente) ?? "",
            id_tipo_prestamo: String(data.id_tipo_prestamo) ?? "",
            id_intermediario: String(data.id_intermediario) ?? "",
            id_aval: String(data.id_aval) ?? "",
            monto: data.monto ?? "",
            tasa_interes: data.tasa_interes ?? "",
            periodicidad: data.periodicidad ?? "",
            plazo: data.plazo ?? 0,
            saldo: data.saldo ?? "",
            fecha_inicio: formattedDateInicio,
            fecha_fin: formattedDateFin,
          });
        })
        .catch((err) => {
          console.error(err);
          setError("Error al obtener datos del préstamo.")
        });
    }
  }, [id]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;

    // if (name === "monto") {
    //   setFormData((prev) => ({
    //     ...prev,
    //     monto: value,
    //     saldo: value, // sync hidden field
    //   }));
    // } else
    if (name === "id_tipo_prestamo") {
      const selectedTipo = tipos_prestamo?.find((tp: TipoPrestamo) => tp.id.toString() === value);
      const isReditos = selectedTipo?.nombre === "Reditos";
      setTipoPrestamoNombre(selectedTipo?.nombre || "");

      setFormData((prev) => ({
        ...prev,
        id_tipo_prestamo: value,
        periodicidad: isReditos ? "mensual" : value,
        plazo: isReditos ? 0 : prev.plazo,
      }));
    } else if (name === "periodicidad") {
      setFormData((prev) => ({ ...prev, periodicidad: value }));
      setFrequency(value.toLowerCase() as Frequency)
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    setShowPaymentScheduleModal(false);

    try {
      const method = id ? "PUT" : "POST";

      // 1. Crear el préstamo
      const response = await fetch(
        id ? `/api/prestamo/${id}` : "/api/prestamo",
        {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        }
      );

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Error guardando el préstamo");

      const id_prestamo = result.prestamo?.id || result.id;

      // 2. Ejecutar todas las operaciones en paralelo usando Promise.all
      const operations = [];

      // 2a. Crear registros de prestamo-inversionista
      for (const selectedInversionista of selectedInversionistas) {
        operations.push(
          fetch(`/api/prestamo-inversionista/${id_prestamo}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id_inversionista: selectedInversionista.id_inversionista,
              monto_invertido: selectedInversionista.monto_invertido,
              ganancia_inversionista: selectedInversionista.ganancia_inversionista,
              ganancia_administrador: selectedInversionista.ganancia_administrador
            }),
          })
        );
      }

      // 2b. Crear cronograma de pagos (solo si no es edición y hay schedule)
      if (!id && paymentSchedule.length > 0) {
        const cronogramaData = {
          cronogramaPagos: paymentSchedule.map(pago => {
            const saldoCapitalInicial = parseFloat(pago.saldo_capital_inicial);
            const pagoCapital = parseFloat(pago.pago_capital);
            const pagoInteres = parseFloat(pago.pago_interes);

            // Calcular el monto_cuota exacto sumando y redondeando
            const montoCuotaExacto = parseFloat((pagoCapital + pagoInteres).toFixed(2));

            // Recalcular el saldo final exacto
            const saldoCapitalFinalExacto = parseFloat((saldoCapitalInicial - pagoCapital).toFixed(2));

            return {
              numero_cuota: pago.numero_cuota,
              fecha_limite: pago.fecha_limite,
              saldo_capital_inicial: saldoCapitalInicial,
              pago_capital: pagoCapital,
              pago_interes: pagoInteres,
              monto_cuota: montoCuotaExacto, // Usar la suma exacta
              saldo_capital_final: saldoCapitalFinalExacto, // Usar el cálculo exacto
              estado: "pendiente"
            };
          })
        };

        operations.push(
          fetch(`/api/cronograma-pagos/${id_prestamo}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(cronogramaData),
          })
        );
      }

      // 3. Ejecutar todas las operaciones en paralelo
      const responses = await Promise.all(operations);

      // 4. Verificar que todas las respuestas sean exitosas
      for (const response of responses) {
        if (!response.ok) {
          const errorResult = await response.json();
          throw new Error(errorResult.error || "Error en operación secundaria");
        }
      }

      setSuccess(id ? "Préstamo modificado exitosamente" : "Préstamo creado exitosamente");

      if (onSave) {
        onSave(result as Prestamo);
      } else {
        setTimeout(() => {
          router.push("/prestamo");
        }, 1500);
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

  const handleClienteSave = (cliente: Cliente) => {
    // Invalidate the query to refetch the updated list of clientes
    queryClient.invalidateQueries({ queryKey: ["cliente"] });

    // Select the new cliente in the form
    setFormData((prev) => ({
      ...prev,
      id_cliente: cliente.id.toString(),
    }));

    // Close the modal and reset tempCliente
    setTempCliente(null);
    setShowClienteModal(false);
  };

  const removeInversionista = (index: number) => {
    setSelectedInversionistas((prev) =>
      prev.filter((_, i) => i !== index)
    );
  };

  const handleIntermediarioSave = (intermediario: Intermediario) => {
    // Invalidate the query to refetch the updated list of intermediarios
    queryClient.invalidateQueries({ queryKey: ["intermediario"] });

    // Select the new intermediarios in the form
    setFormData((prev) => ({
      ...prev,
      id_intermediario: intermediario.id.toString(),
    }));

    // Close the modal and reset tempIntermediarios
    setTempIntermediario(null);
    setShowIntermediarioModal(false);
  };

  const handleAvalSave = (aval: Aval) => {
    // Invalidate the query to refetch the updated list of avales
    queryClient.invalidateQueries({ queryKey: ["aval"] });

    // Select the new aval in the form
    setFormData((prev) => ({
      ...prev,
      id_aval: aval.id.toString(),
    }));

    // Close the modal and reset tempAval
    setTempAval(null);
    setShowAvalModal(false);
  };

  const columns = [
    {
      name: "Pago No.",
      selector: (row: PaymentScheduleRow) => row.numero_cuota,
      sortable: true,
      minWidth: "110px",
      width: "110px",
    },
    {
      name: 'Saldo Capital',
      selector: (row: PaymentScheduleRow) => row.saldo_capital_inicial,
      sortable: true,
      minWidth: "145px",
      format: (row: PaymentScheduleRow) =>
        new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(parseFloat(row.saldo_capital_inicial)),
      sortFunction: (a: PaymentScheduleRow, b: PaymentScheduleRow) => parseFloat(a.saldo_capital_inicial) - parseFloat(b.saldo_capital_inicial),
    },
    {
      name: 'Pago Capital',
      selector: (row: PaymentScheduleRow) => row.pago_capital,
      sortable: true,
      minWidth: "140px",
      format: (row: PaymentScheduleRow) =>
        new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(parseFloat(row.pago_capital)),
      sortFunction: (a: PaymentScheduleRow, b: PaymentScheduleRow) => parseFloat(a.pago_capital) - parseFloat(b.pago_capital),
    },
    {
      name: 'Pago Intereses',
      selector: (row: PaymentScheduleRow) => row.pago_interes,
      sortable: true,
      minWidth: "150px",
      format: (row: PaymentScheduleRow) =>
        new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(parseFloat(row.pago_interes)),
      sortFunction: (a: PaymentScheduleRow, b: PaymentScheduleRow) => parseFloat(a.pago_interes) - parseFloat(b.pago_interes),
    },
    {
      name: 'Monto de Pago',
      selector: (row: PaymentScheduleRow) => row.monto_cuota,
      sortable: true,
      minWidth: "155px",
      format: (row: PaymentScheduleRow) =>
        new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(parseFloat(row.monto_cuota)),
      sortFunction: (a: PaymentScheduleRow, b: PaymentScheduleRow) => parseFloat(a.monto_cuota) - parseFloat(b.monto_cuota),
    },
    {
      name: 'Saldo Capital Restante',
      selector: (row: PaymentScheduleRow) => row.saldo_capital_final,
      sortable: true,
      minWidth: "200px",
      format: (row: PaymentScheduleRow) =>
        new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(parseFloat(row.saldo_capital_final)),
      sortFunction: (a: PaymentScheduleRow, b: PaymentScheduleRow) => parseFloat(a.saldo_capital_final) - parseFloat(b.saldo_capital_final),
    },
    {
      name: "Fecha",
      selector: (row: PaymentScheduleRow) => {
        const [year, month, day] = row.fecha_limite.split('-');
        return `${day}/${month}/${year}`;
      },
      minWidth: "120px",
      width: "120px",
    },
  ];

  return (
    <div className="bg-white shadow-sm border border-gray-200/80 rounded-2xl p-6 lg:p-8 max-w-7xl mx-auto">
      <h2 className="text-2xl font-bold mb-6 text-gray-900 border-b pb-4">
        {id ? "Editar Préstamo" : "Registrar Préstamo"}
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
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

          {/* Tarjeta 1: Participantes */}
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <h3 className="text-lg font-semibold text-gray-800 border-b border-gray-100 pb-2 mb-2">
              Participantes
            </h3>

            {/* Cliente */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Cliente</label>
              <div className="flex gap-2">
                <select
                  name="id_cliente"
                  value={formData.id_cliente || ""}
                  onChange={handleChange}
                  required
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                >
                  <option value="">Selecciona un cliente</option>
                  {clientes?.map((c: Cliente) => (
                    <option key={c.id} value={c.id}>
                      {c.id} - {c.nombre_completo}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowClienteModal(true)}
                  className="p-2.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg border border-blue-100 hover:border-blue-200 transition-colors cursor-pointer"
                  title="Crear cliente nuevo"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Intermediario */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Intermediario</label>
              <div className="flex gap-2">
                <select
                  name="id_intermediario"
                  value={formData.id_intermediario || ""}
                  onChange={handleChange}
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                >
                  <option value="">Ninguno</option>
                  {intermediarios?.map((i: Intermediario) => (
                    <option key={i.id} value={i.id}>
                      {i.id} - {i.nombre_completo}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowIntermediarioModal(true)}
                  className="p-2.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg border border-blue-100 hover:border-blue-200 transition-colors cursor-pointer"
                  title="Crear intermediario nuevo"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Aval */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Aval</label>
              <div className="flex gap-2">
                <select
                  name="id_aval"
                  value={formData.id_aval || ""}
                  onChange={handleChange}
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                >
                  <option value="">Ninguno</option>
                  {avales?.map((a: Aval) => (
                    <option key={a.id} value={a.id}>
                      {a.id} - {a.nombre_completo}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowAvalModal(true)}
                  className="p-2.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg border border-blue-100 hover:border-blue-200 transition-colors cursor-pointer"
                  title="Crear aval nuevo"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* Tarjeta 2: Origen de Fondos */}
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <h3 className="text-lg font-semibold text-gray-800 border-b border-gray-100 pb-2 mb-2">
              Origen de Fondos
            </h3>

            {/* Lista de inversionistas */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Inversionistas</label>

              <div className="mb-3">
                {selectedInversionistas.length === 0 ? (
                  <div className="text-center py-4 border border-dashed border-gray-200 rounded-lg bg-gray-50/50">
                    <p className="text-xs text-gray-400">No hay inversionistas agregados.</p>
                  </div>
                ) : (
                  <div className="border border-gray-100 rounded-lg overflow-hidden divide-y divide-gray-100 max-h-[160px] overflow-y-auto">
                    {selectedInversionistas.map((inv: PrestamoInversionistaWithDetails, i: number) => (
                      <div key={i} className="flex justify-between items-center p-2.5 bg-gray-50/30 hover:bg-gray-50/75 transition-colors">
                        <div className="text-xs text-gray-800 truncate max-w-[140px]">
                          <span className="font-medium">{inv.inversionista?.nombre_completo || `ID: ${inv.id_inversionista}`}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-gray-900 bg-white px-2 py-0.5 rounded border border-gray-200">
                            {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(parseFloat(inv.monto_invertido))}
                          </span>
                          <button
                            type="button"
                            className="text-red-500 hover:text-red-700 p-1 hover:bg-red-50 rounded transition-colors cursor-pointer"
                            onClick={() => removeInversionista(i)}
                            title="Eliminar"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowInversionistaModal(true)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 border border-dashed border-gray-300 hover:border-blue-500 text-gray-600 hover:text-blue-600 rounded-lg text-xs font-medium transition-colors cursor-pointer bg-gray-50/50 hover:bg-blue-50/30"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Agregar inversionista
              </button>
            </div>

            <input
              type="hidden"
              name="inversionistas"
              value={JSON.stringify(selectedInversionistas)}
            />

            {/* Monto */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Monto Total</label>
              <div className="relative rounded-lg shadow-sm">
                <input
                  type="text"
                  name="monto"
                  value={new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(parseFloat(formData.monto || "0") || 0)}
                  readOnly
                  className="w-full border border-gray-200 rounded-lg pl-3 pr-10 py-2 text-gray-500 bg-gray-50 cursor-not-allowed text-sm focus:outline-none"
                />
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3" title="Calculado automáticamente">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
              </div>
              <p className="text-xs text-gray-400 mt-1">
                Sumatoria del capital aportado por los inversionistas.
              </p>
            </div>
          </div>

          {/* Tarjeta 3: Condiciones del Préstamo */}
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm space-y-4">
            <h3 className="text-lg font-semibold text-gray-800 border-b border-gray-100 pb-2 mb-2">
              Condiciones de Préstamo
            </h3>

            {/* Tipo de préstamo */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Préstamo</label>
              <select
                name="id_tipo_prestamo"
                value={formData.id_tipo_prestamo || ""}
                onChange={handleChange}
                required
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
              >
                <option value="">Selecciona un tipo de préstamo</option>
                {tipos_prestamo?.map((tp: TipoPrestamo) => (
                  <option key={tp.id} value={tp.id} title={tp.descripcion}>
                    {tp.nombre}
                  </option>
                ))}
              </select>
            </div>

            {/* Tasa de interés */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {tipoPrestamoNombre === "Reditos" ? "Tasa de Interés Mensual (%)" : "Tasa de Interés Anual (%)"}
              </label>
              <div className="relative rounded-lg shadow-sm">
                <input
                  type="number"
                  name="tasa_interes"
                  step="0.01"
                  value={formData.tasa_interes}
                  onChange={handleChange}
                  required
                  placeholder="0.00"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm pr-8"
                />
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                  <span className="text-gray-400 text-sm">%</span>
                </div>
              </div>
            </div>

            {/* Periodicidad */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Periodicidad</label>
              <select
                name="periodicidad"
                value={formData.periodicidad}
                onChange={handleChange}
                required
                className={`${tipoPrestamoNombre === "Reditos"
                  ? "bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed"
                  : "bg-white border-gray-300 text-black"
                  } w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm`}
                disabled={tipoPrestamoNombre === "Reditos"}
              >
                <option value="">Selecciona la periodicidad</option>
                {plazoOptions?.map((p) => (
                  <option key={p} value={p}>
                    {toTitleCaseWord(p)}
                  </option>
                ))}
              </select>
            </div>

            {/* Plazo */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Plazo</label>
              <input
                type="number"
                name="plazo"
                step="1"
                value={formData.plazo}
                onChange={handleChange}
                disabled={tipoPrestamoNombre === "Reditos"}
                className={`${tipoPrestamoNombre === "Reditos"
                  ? "bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed"
                  : "bg-white border-gray-300 text-black"
                  } w-full border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm`}
              />
            </div>

            <input
              type="hidden"
              step="0.01"
              name="saldo"
              value={formData.monto}
              required
            />

            {/* Fecha de inicio */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Fecha de Inicio</label>
              <input
                type="date"
                name="fecha_inicio"
                value={formData.fecha_inicio}
                onChange={handleChange}
                required
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
              />
            </div>
          </div>

        </div>

        {/* Acciones principales */}
        <div className="flex flex-col sm:flex-row justify-end gap-3 pt-6 border-t border-gray-200">
          <button
            className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            type="button"
            disabled={!formData.id_tipo_prestamo || !formData.monto || !formData.tasa_interes || !formData.periodicidad || (formData.plazo === undefined || formData.plazo === null || isNaN(formData.plazo)) || !formData.fecha_inicio}
            onClick={() => {
              generateSchedule();
              setShowPaymentScheduleModal(true);
            }}
          >
            Ver cronograma de pagos
          </button>
          {showSubmitButton && (
            <button
              type="submit"
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-md shadow-blue-500/10 hover:shadow-lg hover:shadow-blue-500/20 active:scale-98 disabled:bg-gray-300 disabled:cursor-not-allowed cursor-pointer"
              disabled={loading || !paymentSchedule?.length}
            >
              {loading ? "Guardando..." : id ? "Guardar Cambios" : "Registrar"}
            </button>
          )}
        </div>

      </form>

      <EntityModal
        visible={showClienteModal}
        onClose={() => setShowClienteModal(false)}
        onSave={handleClienteSave}
        initialData={tempCliente ?? undefined}
        FormComponent={ClienteForm}
      />
      {showInversionistaModal && (
        <InversionistaEntryModal
          onSave={(entry) => {
            setSelectedInversionistas([...selectedInversionistas, entry]);
            setShowInversionistaModal(false);
          }}
          onCancel={() => setShowInversionistaModal(false)}
        />
      )}
      <EntityModal
        visible={showIntermediarioModal}
        onClose={() => setShowIntermediarioModal(false)}
        onSave={handleIntermediarioSave}
        initialData={tempIntermediario ?? undefined}
        FormComponent={IntermediarioForm}
      />
      <EntityModal
        visible={showAvalModal}
        onClose={() => setShowAvalModal(false)}
        onSave={handleAvalSave}
        initialData={tempAval ?? undefined}
        FormComponent={AvalForm}
      />
      {showPaymentScheduleModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-gray-200/80 rounded-2xl shadow-xl max-w-6xl w-full relative max-h-[90vh] overflow-y-auto p-6 lg:p-8 space-y-6">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-gray-200 pb-4">
              <div>
                <h3 className="text-2xl font-bold text-gray-900">
                  Cronograma de Pagos
                </h3>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  {tipoPrestamoNombre && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">
                      Tipo: {tipoPrestamoNombre}
                    </span>
                  )}
                  {tipoPrestamoNombre === "Reditos" && (
                    <span className="text-xs text-gray-500">
                      Proyección referencial para un período de {paymentSchedule.length} meses
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentScheduleModal(false)}
                className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-lg transition-colors cursor-pointer"
                title="Cerrar"
                aria-label="Cerrar"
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

            {/* Summary KPI Cards */}
            {(tipoPrestamoNombre === "Reditos" || tipoPrestamoNombre === "Financiamiento") && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-blue-600">
                    {tipoPrestamoNombre === "Reditos"
                      ? `Pago mínimo ${frequency}`
                      : `Pago ${frequency}`}
                  </p>
                  <p className="text-2xl font-bold text-blue-700 mt-1">
                    {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(parseFloat(result?.paymentPerPeriod || "0"))}
                  </p>
                </div>

                <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                    {tipoPrestamoNombre === "Reditos"
                      ? "Total proyectado"
                      : "Total a pagar"}
                  </p>
                  <p className="text-2xl font-bold text-gray-900 mt-1">
                    {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(parseFloat(result?.totalToPay || "0"))}
                  </p>
                </div>

                <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                    Número de cuotas
                  </p>
                  <p className="text-2xl font-bold text-gray-900 mt-1">
                    {paymentSchedule.length}{" "}
                    <span className="text-sm font-medium text-gray-500">
                      ({frequency})
                    </span>
                  </p>
                </div>
              </div>
            )}

            {/* Schedule Table Card */}
            <div className="bg-white border border-gray-200/80 rounded-xl shadow-sm overflow-hidden">
              <DataTable
                columns={columns}
                data={paymentSchedule}
                pagination
                paginationPerPage={DEFAULT_ROWS_PER_PAGE}
                paginationRowsPerPageOptions={PAGINATION_ROWS_OPTIONS}
                paginationComponentOptions={paginationComponentOptions}
                customStyles={dataTableCustomStyles}
                persistTableHead
                highlightOnHover
                striped
              />
            </div>

            {/* Footer Actions */}
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-4 border-t border-gray-200">
              <button
                type="button"
                className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-semibold transition-colors cursor-pointer"
                onClick={() => {
                  setShowPaymentScheduleModal(false);
                }}
              >
                Regresar
              </button>
              <button
                type="button"
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-md shadow-blue-500/10 hover:shadow-lg hover:shadow-blue-500/20 active:scale-98 cursor-pointer"
                onClick={() => {
                  setShowSubmitButton(true);
                  setShowPaymentScheduleModal(false);
                }}
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
