"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  fetchAvales,
  fetchClientes,
  fetchIntermediarios,
  fetchPrestamoById,
  fetchPrestamoInversionistasByPrestamoId,
  fetchTiposPrestamo,
  formatCurrency,
  formatDateInput,
  generateAmortizationSchedule,
  generateReditosSchedule,
  parseDiasPago,
  serializeDiasPago,
  toTitleCaseWord,
} from "../lib/helpers";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Aval,
  Cliente,
  Intermediario,
  Inversionista,
  TipoPrestamo,
  PrestamoInversionistaWithDetails,
  Prestamo,
  Result,
  Frequency,
  PaymentDayRule,
  PaymentScheduleRow,
} from "../lib/defintions";
import { EntityModal } from "./EntityModal";
import ClienteForm from "./ClienteForm";
import { InversionistaEntryModal } from "./InversionistaEntryModal";
import IntermediarioForm from "./IntermediarioForm";
import AvalForm from "./AvalForm";
import PaymentDaysSelector from "./PaymentDaysSelector";
import MobileCardList from "./MobileCardList";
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
    tipo_comision_intermediario: "",
    valor_comision_intermediario: "",
  });
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showClienteModal, setShowClienteModal] = useState(false);
  const [selectedInversionistas, setSelectedInversionistas] = useState<PrestamoInversionistaWithDetails[]>([]);
  const [showInversionistaModal, setShowInversionistaModal] = useState(false);
  const [showIntermediarioModal, setShowIntermediarioModal] = useState(false);
  const [showPaymentScheduleModal, setShowPaymentScheduleModal] = useState(false);
  const [showAvalModal, setShowAvalModal] = useState(false);
  const [frequency, setFrequency] = useState<Frequency>("mensual");
  const [paymentDayRule, setPaymentDayRule] = useState<PaymentDayRule>({
    type: "mensual",
  });
  const [result, setResult] = useState<Result | null>(null);
  const [paymentSchedule, setPaymentSchedule] = useState<PaymentScheduleRow[]>([]);
  const [showSubmitButton, setShowSubmitButton] = useState(false);

  const investorsTouchedRef = useRef(false);
  const scheduleRegeneratedRef = useRef(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: clientes } = useQuery({ queryKey: ["cliente"], queryFn: fetchClientes });
  const { data: tipos_prestamo } = useQuery({ queryKey: ["tipo_prestamo"], queryFn: fetchTiposPrestamo });
  const { data: intermediarios } = useQuery({ queryKey: ["intermediario"], queryFn: fetchIntermediarios });
  const { data: avales } = useQuery({ queryKey: ["aval"], queryFn: fetchAvales });

  const plazoOptions: Frequency[] = ["semanal", "quincenal", "mensual"];

  const tipoPrestamoNombre = useMemo(() => {
    const selectedTipo = tipos_prestamo?.find(
      (tp: TipoPrestamo) => tp.id.toString() === formData.id_tipo_prestamo
    );
    return selectedTipo?.nombre || "";
  }, [tipos_prestamo, formData.id_tipo_prestamo]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const generateSchedule = (): boolean => {
    setError(null);
    const numericAmount = parseFloat(formData.monto);
    const numericRate = parseFloat(formData.tasa_interes);
    const numericTerm = parseInt(String(formData.plazo), 10);

    const [year, month, day] = formData.fecha_inicio.split("-").map(Number);
    const fechaInicio = new Date(year, month - 1, day, 12, 0, 0);

    if (isNaN(numericAmount) || numericAmount <= 0) {
      setError("Agrega al menos un inversionista con un monto mayor a 0.");
      return false;
    }
    if (isNaN(numericRate) || numericRate < 0) {
      setError("Ingresa una tasa de interés válida (0 o mayor).");
      return false;
    }
    if (isNaN(fechaInicio.getTime())) {
      setError("Ingresa una fecha de inicio válida.");
      return false;
    }

    if (tipoPrestamoNombre === "Financiamiento") {
      if (isNaN(numericTerm) || numericTerm < 1) {
        setError("El plazo debe ser al menos 1 cuota.");
        return false;
      }

      const schedule = generateAmortizationSchedule(
        numericAmount,
        numericRate,
        numericTerm,
        frequency,
        fechaInicio,
        paymentDayRule
      );

      if (schedule.length === 0) {
        setError("No se pudo generar el cronograma de pagos.");
        return false;
      }

      const totalToPay = schedule.reduce(
        (sum, row) => sum + parseFloat(row.monto_cuota),
        0
      );
      const paymentPerPeriod = parseFloat(schedule[0].monto_cuota);

      setResult({
        totalToPay: totalToPay.toFixed(2),
        paymentPerPeriod: paymentPerPeriod.toFixed(2),
      });
      setPaymentSchedule(schedule);
      return true;
    } else if (tipoPrestamoNombre === "Reditos") {
      const numberOfPeriodsToProject =
        !isNaN(numericTerm) && numericTerm > 0 ? numericTerm : 6;

      const schedule = generateReditosSchedule(
        numericAmount,
        numericRate,
        numberOfPeriodsToProject,
        frequency,
        fechaInicio,
        paymentDayRule
      );

      if (schedule.length === 0) {
        setError("No se pudo generar el cronograma de pagos.");
        return false;
      }

      const totalToPay = schedule.reduce(
        (sum, row) => sum + parseFloat(row.monto_cuota),
        0
      );
      const paymentPerPeriod = parseFloat(schedule[0].monto_cuota);

      setResult({
        totalToPay: totalToPay.toFixed(2),
        paymentPerPeriod: paymentPerPeriod.toFixed(2),
      });
      setPaymentSchedule(schedule);
      return true;
    } else {
      setError("Selecciona un tipo de préstamo válido.");
      return false;
    }
  };

  useEffect(() => {
    setShowSubmitButton((prev) => (prev ? false : prev));
  }, [formData, paymentDayRule]);

  useEffect(() => {
    if (id && !investorsTouchedRef.current) return;

    const total = selectedInversionistas.reduce((sum, inv) => {
      return sum + (parseFloat(inv.monto_invertido) || 0);
    }, 0);

    setMontoInvertido(total);
  }, [selectedInversionistas, id]);

  // Update formData when montoInvertido changes (only when user edits investors or creates a loan)
  useEffect(() => {
    if (id && !investorsTouchedRef.current) return;

    setFormData((prev) => {
      const prevMonto = parseFloat(prev.monto) || 0;
      const prevSaldo = parseFloat(prev.saldo) || 0;
      const paidDown = id ? Math.max(0, prevMonto - prevSaldo) : 0;
      const nextSaldo = Math.max(0, montoInvertido - paidDown);
      return {
        ...prev,
        monto: String(montoInvertido),
        saldo: String(nextSaldo),
      };
    });
  }, [montoInvertido, id]);

  useEffect(() => {
    if (!id) return;
    let active = true;

    Promise.all([
      fetchPrestamoById(id),
      fetchPrestamoInversionistasByPrestamoId(id),
    ])
      .then(([data, prestamoInvs]) => {
        if (!active) return;
        if (!data) {
          setError("Préstamo no encontrado.");
          return;
        }

        const formattedDateInicio = formatDateInput(data.fecha_inicio);
        const formattedDateFin = formatDateInput(data.fecha_fin);
        const normalizedFreq = (
          data.periodicidad ? data.periodicidad.toLowerCase() : "mensual"
        ) as Frequency;
        const rateDecimal = parseFloat(String(data.tasa_interes ?? "0"));
        const ratePercent = isNaN(rateDecimal)
          ? ""
          : String(parseFloat((rateDecimal * 100).toFixed(4)));

        const resolvedFreq: Frequency = plazoOptions.includes(normalizedFreq)
          ? normalizedFreq
          : "mensual";
        setFrequency(resolvedFreq);
        const startParts = formattedDateInicio.split("-").map(Number);
        const startLocalDate =
          startParts.length === 3
            ? new Date(startParts[0], startParts[1] - 1, startParts[2], 12, 0, 0)
            : undefined;
        setPaymentDayRule(
          parseDiasPago(resolvedFreq, data.dias_pago, startLocalDate)
        );
        setMontoInvertido(parseFloat(String(data.monto ?? "0")) || 0);

        const comTipo = data.tipo_comision_intermediario ?? "";
        const comValRaw =
          data.valor_comision_intermediario != null
            ? parseFloat(String(data.valor_comision_intermediario))
            : NaN;
        const comValDisplay = isNaN(comValRaw)
          ? ""
          : comTipo === "porcentaje_interes" || comTipo === "porcentaje_monto"
          ? String(parseFloat((comValRaw * 100).toFixed(4)))
          : String(comValRaw);

        setFormData({
          id_cliente: data.id_cliente != null ? String(data.id_cliente) : "",
          id_tipo_prestamo:
            data.id_tipo_prestamo != null ? String(data.id_tipo_prestamo) : "",
          id_intermediario:
            data.id_intermediario != null ? String(data.id_intermediario) : "",
          id_aval: data.id_aval != null ? String(data.id_aval) : "",
          monto: data.monto != null ? String(data.monto) : "0",
          tasa_interes: ratePercent,
          periodicidad: plazoOptions.includes(normalizedFreq)
            ? normalizedFreq
            : "",
          plazo: Number(data.plazo ?? 0),
          saldo: data.saldo != null ? String(data.saldo) : "0",
          fecha_inicio: formattedDateInicio,
          fecha_fin: formattedDateFin,
          tipo_comision_intermediario: comTipo,
          valor_comision_intermediario: comValDisplay,
        });

        if (prestamoInvs && prestamoInvs.length > 0) {
          setSelectedInversionistas(
            prestamoInvs.map((pi) => ({
              id_inversionista: pi.id_inversionista,
              monto_invertido: String(pi.monto_invertido),
              ganancia_inversionista: String(pi.ganancia_inversionista),
              ganancia_administrador: String(pi.ganancia_administrador),
              inversionista: {
                id: pi.id_inversionista,
                nombre_completo:
                  pi.nombre_completo || `ID: ${pi.id_inversionista}`,
                email: pi.email ?? null,
                fecha_registro: null,
                saldo: "0",
                created_at: "",
                updated_at: "",
              } as Inversionista,
            }))
          );
        }
      })
      .catch((err) => {
        if (!active) return;
        console.error(err);
        setError("Error al obtener datos del préstamo.");
      });

    return () => {
      active = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;

    if (name === "id_tipo_prestamo") {
      const selectedTipo = tipos_prestamo?.find(
        (tp: TipoPrestamo) => tp.id.toString() === value
      );
      const isReditos = selectedTipo?.nombre === "Reditos";

      if (isReditos) {
        setFrequency("mensual");
        setPaymentDayRule({ type: "mensual" });
      }

      setFormData((prev) => ({
        ...prev,
        id_tipo_prestamo: value,
        periodicidad: isReditos ? "mensual" : prev.periodicidad || "",
        plazo: isReditos ? 0 : prev.plazo,
        tipo_comision_intermediario:
          isReditos && prev.id_intermediario && !prev.tipo_comision_intermediario
            ? "primera_cuota_interes"
            : prev.tipo_comision_intermediario,
      }));
    } else if (name === "id_intermediario") {
      setFormData((prev) => {
        if (!value) {
          return {
            ...prev,
            id_intermediario: "",
            tipo_comision_intermediario: "",
            valor_comision_intermediario: "",
          };
        }
        const shouldDefaultReditos =
          tipoPrestamoNombre === "Reditos" && !prev.tipo_comision_intermediario;
        return {
          ...prev,
          id_intermediario: value,
          tipo_comision_intermediario: shouldDefaultReditos
            ? "primera_cuota_interes"
            : prev.tipo_comision_intermediario,
        };
      });
    } else if (name === "tipo_comision_intermediario") {
      setFormData((prev) => ({
        ...prev,
        tipo_comision_intermediario: value,
        valor_comision_intermediario:
          value === "" || value === "primera_cuota_interes"
            ? ""
            : prev.valor_comision_intermediario,
      }));
    } else if (name === "periodicidad") {
      setFormData((prev) => ({ ...prev, periodicidad: value }));
      if (value) {
        const nextFreq = value.toLowerCase() as Frequency;
        setFrequency(nextFreq);
        const parts = formData.fecha_inicio.split("-").map(Number);
        const startLocal =
          parts.length === 3
            ? new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0)
            : new Date();
        setPaymentDayRule(parseDiasPago(nextFreq, null, startLocal));
      }
    } else if (name === "plazo") {
      const parsed = value === "" ? 0 : parseInt(value, 10);
      setFormData((prev) => ({
        ...prev,
        plazo: isNaN(parsed) ? 0 : parsed,
      }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || submitted) return;
    setLoading(true);
    setError(null);
    setSuccess(null);

    setShowPaymentScheduleModal(false);

    try {
      const montoNum = parseFloat(formData.monto);
      if (isNaN(montoNum) || montoNum <= 0) {
        throw new Error("El monto del préstamo debe ser mayor a 0.");
      }

      const inversionistasPayload = selectedInversionistas.map((inv) => ({
        id_inversionista: inv.id_inversionista,
        monto_invertido: inv.monto_invertido,
        ganancia_inversionista: inv.ganancia_inversionista,
        ganancia_administrador: inv.ganancia_administrador,
      }));

      const cronogramaPayload =
        (!id || scheduleRegeneratedRef.current) && paymentSchedule.length > 0
          ? paymentSchedule.map((pago) => {
              const saldoCapitalInicial = parseFloat(
                pago.saldo_capital_inicial
              );
              const pagoCapital = parseFloat(pago.pago_capital);
              const pagoInteres = parseFloat(pago.pago_interes);
              const montoCuotaExacto = parseFloat(
                (pagoCapital + pagoInteres).toFixed(2)
              );
              const saldoCapitalFinalExacto = parseFloat(
                (saldoCapitalInicial - pagoCapital).toFixed(2)
              );

              return {
                numero_cuota: pago.numero_cuota,
                fecha_limite: pago.fecha_limite,
                saldo_capital_inicial: saldoCapitalInicial,
                pago_capital: pagoCapital,
                pago_interes: pagoInteres,
                monto_cuota: montoCuotaExacto,
                saldo_capital_final: saldoCapitalFinalExacto,
                estado: "pendiente",
              };
            })
          : undefined;

      const method = id ? "PUT" : "POST";
      const response = await fetch(
        id ? `/api/prestamo/${id}` : "/api/prestamo",
        {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...formData,
            dias_pago: serializeDiasPago(paymentDayRule),
            inversionistas:
              !id || investorsTouchedRef.current
                ? inversionistasPayload
                : undefined,
            cronogramaPagos: cronogramaPayload,
          }),
        }
      );

      const responseData = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(responseData.error || "Error guardando el préstamo");
      }

      await queryClient.invalidateQueries({ queryKey: ["prestamo"] });
      await queryClient.invalidateQueries({ queryKey: ["inversionista"] });
      await queryClient.invalidateQueries({ queryKey: ["pago-beneficiario"] });
      if (id) {
        await queryClient.invalidateQueries({ queryKey: ["prestamo", id] });
        await queryClient.invalidateQueries({
          queryKey: ["prestamo-detail", id],
        });
        await queryClient.invalidateQueries({
          queryKey: ["cronograma-pagos", id],
        });
        await queryClient.invalidateQueries({
          queryKey: ["prestamo-inversionista", id],
        });
      }

      setSubmitted(true);
      setSuccess(
        id
          ? "Préstamo modificado exitosamente"
          : "Préstamo creado exitosamente"
      );

      if (onSave) {
        onSave((responseData.prestamo ?? responseData) as Prestamo);
      } else {
        redirectTimerRef.current = setTimeout(() => {
          router.push("/prestamo");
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

  const handleClienteSave = (cliente: Cliente) => {
    queryClient.invalidateQueries({ queryKey: ["cliente"] });
    setFormData((prev) => ({
      ...prev,
      id_cliente: cliente.id.toString(),
    }));
    setShowClienteModal(false);
  };

  const removeInversionista = (index: number) => {
    investorsTouchedRef.current = true;
    setSelectedInversionistas((prev) => prev.filter((_, i) => i !== index));
  };

  const handleIntermediarioSave = (intermediario: Intermediario) => {
    queryClient.invalidateQueries({ queryKey: ["intermediario"] });
    setFormData((prev) => ({
      ...prev,
      id_intermediario: intermediario.id.toString(),
    }));
    setShowIntermediarioModal(false);
  };

  const handleAvalSave = (aval: Aval) => {
    queryClient.invalidateQueries({ queryKey: ["aval"] });
    setFormData((prev) => ({
      ...prev,
      id_aval: aval.id.toString(),
    }));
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
      format: (row: PaymentScheduleRow) => formatCurrency(row.saldo_capital_inicial),
      sortFunction: (a: PaymentScheduleRow, b: PaymentScheduleRow) => parseFloat(a.saldo_capital_inicial) - parseFloat(b.saldo_capital_inicial),
    },
    {
      name: 'Pago Capital',
      selector: (row: PaymentScheduleRow) => row.pago_capital,
      sortable: true,
      minWidth: "140px",
      format: (row: PaymentScheduleRow) => formatCurrency(row.pago_capital),
      sortFunction: (a: PaymentScheduleRow, b: PaymentScheduleRow) => parseFloat(a.pago_capital) - parseFloat(b.pago_capital),
    },
    {
      name: 'Pago Intereses',
      selector: (row: PaymentScheduleRow) => row.pago_interes,
      sortable: true,
      minWidth: "150px",
      format: (row: PaymentScheduleRow) => formatCurrency(row.pago_interes),
      sortFunction: (a: PaymentScheduleRow, b: PaymentScheduleRow) => parseFloat(a.pago_interes) - parseFloat(b.pago_interes),
    },
    {
      name: 'Monto de Pago',
      selector: (row: PaymentScheduleRow) => row.monto_cuota,
      sortable: true,
      minWidth: "155px",
      format: (row: PaymentScheduleRow) => formatCurrency(row.monto_cuota),
      sortFunction: (a: PaymentScheduleRow, b: PaymentScheduleRow) => parseFloat(a.monto_cuota) - parseFloat(b.monto_cuota),
    },
    {
      name: 'Saldo Capital Restante',
      selector: (row: PaymentScheduleRow) => row.saldo_capital_final,
      sortable: true,
      minWidth: "200px",
      format: (row: PaymentScheduleRow) => formatCurrency(row.saldo_capital_final),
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

            {/* Comisión de Intermediario (solo cuando hay intermediario) */}
            {formData.id_intermediario && (
              <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-3.5 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Comisión de Intermediario
                  </label>
                  <select
                    name="tipo_comision_intermediario"
                    value={formData.tipo_comision_intermediario}
                    onChange={handleChange}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                  >
                    <option value="">Sin comisión automática</option>
                    <option value="primera_cuota_interes">
                      Primera cuota de interés (100% cuota #1)
                    </option>
                    <option value="porcentaje_interes">
                      Porcentaje de cada interés (%)
                    </option>
                    <option value="porcentaje_monto">
                      Porcentaje único del monto (%)
                    </option>
                    <option value="monto_fijo">Monto fijo único ($)</option>
                  </select>
                </div>

                {formData.tipo_comision_intermediario &&
                  formData.tipo_comision_intermediario !==
                    "primera_cuota_interes" && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        {formData.tipo_comision_intermediario === "monto_fijo"
                          ? "Monto de Comisión ($)"
                          : "Porcentaje de Comisión (%)"}
                      </label>
                      <div className="relative rounded-lg shadow-sm">
                        {formData.tipo_comision_intermediario ===
                          "monto_fijo" && (
                          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                            <span className="text-gray-400 text-sm">$</span>
                          </div>
                        )}
                        <input
                          type="number"
                          name="valor_comision_intermediario"
                          step="0.01"
                          min="0.01"
                          max={
                            formData.tipo_comision_intermediario ===
                            "monto_fijo"
                              ? undefined
                              : "100"
                          }
                          required
                          placeholder="0.00"
                          value={formData.valor_comision_intermediario}
                          onChange={handleChange}
                          className={`w-full border border-gray-300 rounded-lg py-2 text-black bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm ${
                            formData.tipo_comision_intermediario ===
                            "monto_fijo"
                              ? "pl-7 pr-3"
                              : "pl-3 pr-8"
                          }`}
                        />
                        {formData.tipo_comision_intermediario !==
                          "monto_fijo" && (
                          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                            <span className="text-gray-400 text-sm">%</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
              </div>
            )}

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
                            {formatCurrency(inv.monto_invertido)}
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
                  value={formatCurrency(formData.monto)}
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
                  min="0"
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

            {/* Días de pago (dinámico según periodicidad) */}
            {formData.periodicidad && (
              <PaymentDaysSelector
                frequency={frequency}
                fechaInicio={formData.fecha_inicio}
                rule={paymentDayRule}
                onChange={setPaymentDayRule}
                disabled={tipoPrestamoNombre === "Reditos"}
              />
            )}

            {/* Plazo */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Plazo
                {tipoPrestamoNombre !== "Reditos" && formData.periodicidad
                  ? ` (${
                      frequency === "semanal"
                        ? "semanas"
                        : frequency === "quincenal"
                        ? "quincenas"
                        : "meses"
                    })`
                  : ""}
              </label>
              <input
                type="number"
                name="plazo"
                step="1"
                min={tipoPrestamoNombre === "Reditos" ? 0 : 1}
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
              value={formData.saldo}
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
            disabled={
              !formData.id_tipo_prestamo ||
              !(parseFloat(formData.monto) > 0) ||
              formData.tasa_interes === "" ||
              !formData.periodicidad ||
              (tipoPrestamoNombre !== "Reditos" &&
                (!formData.plazo || Number(formData.plazo) < 1)) ||
              !formData.fecha_inicio
            }
            onClick={() => {
              if (generateSchedule()) {
                setShowPaymentScheduleModal(true);
              }
            }}
          >
            Ver cronograma de pagos
          </button>
          {(showSubmitButton || Boolean(id)) && (
            <button
              type="submit"
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-md shadow-blue-500/10 hover:shadow-lg hover:shadow-blue-500/20 active:scale-98 disabled:bg-gray-300 disabled:shadow-none disabled:cursor-not-allowed cursor-pointer"
              disabled={loading || submitted || (!id && !paymentSchedule?.length)}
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
        FormComponent={ClienteForm}
      />
      {showInversionistaModal && (
        <InversionistaEntryModal
          excludeIds={selectedInversionistas.map((i) => i.id_inversionista)}
          onSave={(entry) => {
            investorsTouchedRef.current = true;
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
        FormComponent={IntermediarioForm}
      />
      <EntityModal
        visible={showAvalModal}
        onClose={() => setShowAvalModal(false)}
        onSave={handleAvalSave}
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
                    {formatCurrency(result?.paymentPerPeriod)}
                  </p>
                </div>

                <div className="bg-slate-50 border border-gray-200/80 rounded-xl p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                    {tipoPrestamoNombre === "Reditos"
                      ? "Total proyectado"
                      : "Total a pagar"}
                  </p>
                  <p className="text-2xl font-bold text-gray-900 mt-1">
                    {formatCurrency(result?.totalToPay)}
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
              <div className="hidden md:block">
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

              <MobileCardList
                items={paymentSchedule}
                getKey={(row) => row.numero_cuota}
                resetKey={paymentSchedule.length}
                emptyMessage="No hay cuotas en el cronograma."
                renderCard={(row) => {
                  const [year, month, day] = row.fecha_limite.split("-");
                  return (
                    <div className="bg-white border border-gray-200/80 rounded-2xl p-4 shadow-xs space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-gray-900">
                          Cuota #{row.numero_cuota}
                        </span>
                        <span className="text-sm font-bold text-blue-700">
                          {formatCurrency(row.monto_cuota)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                        <div>
                          <span className="text-gray-400 block">
                            Pago Capital
                          </span>
                          <span className="font-semibold text-gray-800">
                            {formatCurrency(row.pago_capital)}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-400 block">
                            Pago Intereses
                          </span>
                          <span className="font-semibold text-gray-800">
                            {formatCurrency(row.pago_interes)}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-400 block">Fecha</span>
                          <span className="font-medium text-gray-700">
                            {day}/{month}/{year}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-400 block">
                            Saldo Restante
                          </span>
                          <span className="font-semibold text-gray-800">
                            {formatCurrency(row.saldo_capital_final)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }}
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
                  scheduleRegeneratedRef.current = true;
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
