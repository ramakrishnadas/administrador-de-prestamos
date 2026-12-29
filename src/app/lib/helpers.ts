import {
  AuditLogEntry,
  Aval,
  Cliente,
  CronogramaPagos,
  EstadoPagoBeneficiario,
  Frequency,
  Intermediario,
  Inversionista,
  MovimientoInversionista,
  Pago,
  PagoBeneficiario,
  PaymentDayRule,
  PaymentScheduleRow,
  Prestamo,
  PrestamoDetailBundle,
  PrestamoInversionista,
  TipoComisionIntermediario,
  TipoMovimientoInversionista,
  TipoPrestamo,
  Usuario,
} from "./defintions";

async function fetchJson<T>(url: string, fallbackError: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const message =
      body && typeof body === "object" && "error" in body
        ? String((body as { error?: unknown }).error)
        : fallbackError;
    throw new Error(message || fallbackError);
  }
  return res.json() as Promise<T>;
}

async function fetchJsonOrNull<T>(
  url: string,
  fallbackError: string
): Promise<T | null> {
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const message =
      body && typeof body === "object" && "error" in body
        ? String((body as { error?: unknown }).error)
        : fallbackError;
    throw new Error(message || fallbackError);
  }
  return res.json() as Promise<T>;
}

export const fetchClientes = (): Promise<Cliente[]> =>
  fetchJson<Cliente[]>("/api/cliente", "Error al obtener clientes");

export const fetchInversionistas = (): Promise<Inversionista[]> =>
  fetchJson<Inversionista[]>(
    "/api/inversionista",
    "Error al obtener inversionistas"
  );

export const fetchIntermediarios = (): Promise<Intermediario[]> =>
  fetchJson<Intermediario[]>(
    "/api/intermediario",
    "Error al obtener intermediarios"
  );

export const fetchPagos = (): Promise<Pago[]> =>
  fetchJson<Pago[]>("/api/pago", "Error al obtener pagos");

export const fetchPrestamos = (): Promise<Prestamo[]> =>
  fetchJson<Prestamo[]>("/api/prestamo", "Error al obtener préstamos");

export const fetchTiposPrestamo = (): Promise<TipoPrestamo[]> =>
  fetchJson<TipoPrestamo[]>(
    "/api/tipo_prestamo",
    "Error al obtener tipos de préstamo"
  );

export const fetchAvales = (): Promise<Aval[]> =>
  fetchJson<Aval[]>("/api/aval", "Error al obtener avales");

export const fetchClienteById = (id: string): Promise<Cliente | null> =>
  fetchJsonOrNull<Cliente>(`/api/cliente/${id}`, "Error al obtener cliente");

export const fetchPagosById = (id: string): Promise<Pago[] | null> =>
  fetchJsonOrNull<Pago[]>(`/api/pago/${id}`, "Error al obtener pagos");

export const fetchInversionistaById = (
  id: string
): Promise<Inversionista | null> =>
  fetchJsonOrNull<Inversionista>(
    `/api/inversionista/${id}`,
    "Error al obtener inversionista"
  );

export const fetchIntermediarioById = (
  id: string
): Promise<Intermediario | null> =>
  fetchJsonOrNull<Intermediario>(
    `/api/intermediario/${id}`,
    "Error al obtener intermediario"
  );

export const fetchTipoPrestamoById = (
  id: string
): Promise<TipoPrestamo | null> =>
  fetchJsonOrNull<TipoPrestamo>(
    `/api/tipo_prestamo/${id}`,
    "Error al obtener tipo de préstamo"
  );

export const fetchAvalById = (id: string): Promise<Aval | null> =>
  fetchJsonOrNull<Aval>(`/api/aval/${id}`, "Error al obtener aval");

export const fetchPrestamoById = (id: string): Promise<Prestamo | null> =>
  fetchJsonOrNull<Prestamo>(`/api/prestamo/${id}`, "Error al obtener préstamo");

export const fetchPrestamoDetail = (
  id: string
): Promise<PrestamoDetailBundle | null> =>
  fetchJsonOrNull<PrestamoDetailBundle>(
    `/api/prestamo/${id}?include=full`,
    "Error al obtener detalles del préstamo"
  );

export const fetchPrestamoInversionistasByPrestamoId = (
  id: string
): Promise<PrestamoInversionista[] | null> =>
  fetchJsonOrNull<PrestamoInversionista[]>(
    `/api/prestamo-inversionista/${id}`,
    "Error al obtener inversionistas del préstamo"
  );

export const fetchCronogramaById = (
  id_prestamo: string
): Promise<CronogramaPagos[] | null> =>
  fetchJsonOrNull<CronogramaPagos[]>(
    `/api/cronograma-pagos/${id_prestamo}`,
    "Error al obtener cronograma de pagos"
  );

export const fetchMovimientosInversionista = (
  idInversionista?: string | number
): Promise<MovimientoInversionista[]> => {
  const query =
    idInversionista !== undefined && String(idInversionista).trim() !== ""
      ? `?id_inversionista=${encodeURIComponent(String(idInversionista))}`
      : "";
  return fetchJson<MovimientoInversionista[]>(
    `/api/movimiento-inversionista${query}`,
    "Error al obtener movimientos de capital"
  );
};

export const fetchPagosBeneficiario = (filters?: {
  estado?: string;
  tipo_beneficiario?: string;
  id_inversionista?: string | number;
  id_intermediario?: string | number;
  id_prestamo?: string | number;
}): Promise<PagoBeneficiario[]> => {
  const params = new URLSearchParams();
  if (filters?.estado) params.set("estado", filters.estado);
  if (filters?.tipo_beneficiario)
    params.set("tipo_beneficiario", filters.tipo_beneficiario);
  if (filters?.id_inversionista !== undefined && filters.id_inversionista !== "")
    params.set("id_inversionista", String(filters.id_inversionista));
  if (filters?.id_intermediario !== undefined && filters.id_intermediario !== "")
    params.set("id_intermediario", String(filters.id_intermediario));
  if (filters?.id_prestamo !== undefined && filters.id_prestamo !== "")
    params.set("id_prestamo", String(filters.id_prestamo));
  const qs = params.toString();
  return fetchJson<PagoBeneficiario[]>(
    `/api/pago-beneficiario${qs ? `?${qs}` : ""}`,
    "Error al obtener liquidaciones"
  );
};

export const fetchUsuarios = (): Promise<Usuario[]> =>
  fetchJson<Usuario[]>("/api/usuario", "Error al obtener usuarios");

export const fetchAuditLogs = (filters?: {
  id_usuario?: string | number;
  entidad?: string;
  accion?: string;
  limit?: number;
}): Promise<AuditLogEntry[]> => {
  const params = new URLSearchParams();
  if (filters?.id_usuario !== undefined && filters.id_usuario !== "")
    params.set("id_usuario", String(filters.id_usuario));
  if (filters?.entidad) params.set("entidad", filters.entidad);
  if (filters?.accion) params.set("accion", filters.accion);
  if (filters?.limit) params.set("limit", String(filters.limit));
  const qs = params.toString();
  return fetchJson<AuditLogEntry[]>(
    `/api/actividad${qs ? `?${qs}` : ""}`,
    "Error al obtener bitácora de actividad"
  );
};

export function formatDateTimeString(
  dateInput: string | Date | null | undefined
): string {
  if (!dateInput) return "—";
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return "—";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

export function getAuditAccionLabel(accion: string): string {
  switch (accion) {
    case "crear":
      return "Creó";
    case "editar":
      return "Editó";
    case "eliminar":
      return "Eliminó";
    case "registrar_pago":
      return "Registró pago";
    case "liquidar":
      return "Liquidó";
    case "revertir":
      return "Revirtió";
    case "cancelar":
      return "Canceló";
    case "deposito":
      return "Depósito";
    case "retiro":
      return "Retiro";
    case "ajuste":
      return "Ajuste";
    default:
      return accion;
  }
}

export function getAuditEntidadLabel(entidad: string): string {
  switch (entidad) {
    case "prestamo":
      return "Préstamo";
    case "pago":
      return "Pago";
    case "pago_beneficiario":
      return "Liquidación";
    case "movimiento_inversionista":
      return "Capital Inv.";
    case "cliente":
      return "Cliente";
    case "inversionista":
      return "Inversionista";
    case "intermediario":
      return "Intermediario";
    case "aval":
      return "Aval";
    case "usuario":
      return "Usuario";
    default:
      return entidad;
  }
}

const USD_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function formatCurrency(value: string | number | null | undefined): string {
  const num = typeof value === "number" ? value : parseFloat(String(value ?? "0"));
  const safe = isNaN(num) ? 0 : num;
  return USD_FORMATTER.format(safe);
}

export function formatComisionIntermediario(
  tipo?: TipoComisionIntermediario | null,
  valor?: string | number | null
): string {
  if (!tipo) return "Sin comisión automática";
  const num = valor !== null && valor !== undefined ? parseFloat(String(valor)) : NaN;
  switch (tipo) {
    case "primera_cuota_interes":
      return "1ª cuota de interés (100%)";
    case "porcentaje_interes":
      return isNaN(num)
        ? "% sobre cada interés"
        : `${parseFloat((num * 100).toFixed(2))}% de cada interés`;
    case "porcentaje_monto":
      return isNaN(num)
        ? "% único del monto"
        : `${parseFloat((num * 100).toFixed(2))}% único del monto`;
    case "monto_fijo":
      return isNaN(num) ? "Monto fijo único" : `Monto fijo (${formatCurrency(num)})`;
    default:
      return "Sin comisión automática";
  }
}

export function getTipoMovimientoLabel(tipo: TipoMovimientoInversionista): string {
  switch (tipo) {
    case "deposito":
      return "Depósito";
    case "retiro":
      return "Retiro";
    case "inversion_prestamo":
      return "Inversión en préstamo";
    case "retorno_capital":
      return "Retorno de capital";
    case "reinversion_ganancia":
      return "Reinversión de ganancia";
    case "ajuste":
      return "Ajuste manual";
    default:
      return tipo;
  }
}

export function getEstadoLiquidacionLabel(estado: EstadoPagoBeneficiario): string {
  switch (estado) {
    case "pendiente":
      return "Pendiente";
    case "pagado":
      return "Pagado";
    case "reinvirtio":
      return "Reinvertido";
    case "mixto":
      return "Mixto";
    case "cancelado":
      return "Cancelado";
    default:
      return estado;
  }
}

export function formatDateString(
  dateInput: string | Date | null | undefined
): string {
  if (!dateInput) return "";

  const str =
    dateInput instanceof Date
      ? dateInput.toISOString()
      : dateInput.toString();

  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, year, month, day] = match;
    return `${day}/${month}/${year}`;
  }

  const date = new Date(str);
  if (isNaN(date.getTime())) return "";
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const year = date.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export function formatDateInput(
  dateInput: string | Date | null | undefined
): string {
  if (!dateInput) return "";

  const str =
    dateInput instanceof Date
      ? dateInput.toISOString()
      : dateInput.toString();

  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[1]}-${match[2]}-${match[3]}`;
  }

  const date = new Date(str);
  if (isNaN(date.getTime())) return "";
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDate(fecha: Date): string {
  return formatDateString(fecha);
}

export function getDaysBetweenDateStrings(
  dateStr1: string,
  dateStr2: string
): number {
  const parseFormattedDate = (dateStr: string): number => {
    const parts = dateStr.split("/").map(Number);
    if (parts.length !== 3 || parts.some((n) => isNaN(n))) return NaN;
    const [day, month, year] = parts;
    return Date.UTC(year, month - 1, day);
  };

  const utc1 = parseFormattedDate(dateStr1);
  const utc2 = parseFormattedDate(dateStr2);
  if (isNaN(utc1) || isNaN(utc2)) return 0;

  return Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24));
}

export async function getLastPaymentDate(
  id: number
): Promise<string | Date | null> {
  const pagos = await fetchPagosById(String(id));
  if (!pagos || pagos.length === 0) return null;

  const latestPayment = [...pagos].sort(
    (a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()
  )[0];

  return latestPayment?.fecha || null;
}

function formatDateForDB(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export const WEEKDAY_OPTIONS = [
  { value: 1, key: "lunes", label: "Lunes" },
  { value: 2, key: "martes", label: "Martes" },
  { value: 3, key: "miercoles", label: "Miércoles" },
  { value: 4, key: "jueves", label: "Jueves" },
  { value: 5, key: "viernes", label: "Viernes" },
  { value: 6, key: "sabado", label: "Sábado" },
  { value: 0, key: "domingo", label: "Domingo" },
] as const;

export const QUINCENAL_PRESETS: {
  value: string;
  label: string;
  days: [number, number];
}[] = [
  { value: "1,16", label: "Días 1 y 16", days: [1, 16] },
  { value: "5,20", label: "Días 5 y 20", days: [5, 20] },
  { value: "10,25", label: "Días 10 y 25", days: [10, 25] },
  { value: "15,31", label: "Día 15 y último día del mes", days: [15, 31] },
];

export function serializeDiasPago(rule?: PaymentDayRule | null): string | null {
  if (!rule || rule.type === "mensual") return null;
  if (rule.type === "quincenal") {
    const [d1, d2] = [...rule.days].sort((a, b) => a - b);
    return `${d1},${d2}`;
  }
  const found = WEEKDAY_OPTIONS.find((w) => w.value === rule.weekday);
  return found ? found.key : null;
}

export function parseDiasPago(
  frequency: Frequency | string,
  raw: string | null | undefined,
  fallbackStartDate?: Date
): PaymentDayRule {
  const normalizedFreq = String(frequency || "mensual").toLowerCase() as Frequency;
  const trimmed = String(raw ?? "").trim().toLowerCase();

  if (normalizedFreq === "quincenal") {
    const match = trimmed.match(/^(\d{1,2}),(\d{1,2})$/);
    if (match) {
      const a = Number(match[1]);
      const b = Number(match[2]);
      if (a >= 1 && a <= 27 && b > a && b <= 31) {
        return { type: "quincenal", days: [a, b], skipFirst: false };
      }
    }
    return { type: "quincenal", days: [1, 16], skipFirst: false };
  }

  if (normalizedFreq === "semanal") {
    const found = WEEKDAY_OPTIONS.find((w) => w.key === trimmed);
    if (found) {
      return { type: "semanal", weekday: found.value, skipFirst: false };
    }
    const defaultWeekday = fallbackStartDate ? fallbackStartDate.getDay() : 1;
    return { type: "semanal", weekday: defaultWeekday, skipFirst: false };
  }

  return { type: "mensual" };
}

export function formatDiasPago(
  periodicidad?: string | null,
  diasPago?: string | null
): string {
  const freq = String(periodicidad ?? "").trim().toLowerCase();
  const raw = String(diasPago ?? "").trim().toLowerCase();

  if (freq === "mensual") {
    return "Automático (día de fecha de inicio)";
  }

  if (freq === "quincenal") {
    if (!raw) return "Sin regla fija";
    const match = raw.match(/^(\d{1,2}),(\d{1,2})$/);
    if (match) {
      const d1 = Number(match[1]);
      const d2 = Number(match[2]);
      if (d2 >= 31) return `Día ${d1} y último día del mes`;
      return `Días ${d1} y ${d2} de cada mes`;
    }
    return raw;
  }

  if (freq === "semanal") {
    if (!raw) return "Automático (según fecha de inicio)";
    const found = WEEKDAY_OPTIONS.find((w) => w.key === raw);
    return found ? `Todos los ${found.label.toLowerCase()}` : raw;
  }

  return "Automático";
}

function addRecurringPeriod(
  startYear: number,
  startMonth: number,
  startDay: number,
  frequency: Frequency,
  step: number
): string {
  if (frequency === "mensual") {
    const totalMonths = startMonth + step;
    const year = startYear + Math.floor(totalMonths / 12);
    const month = totalMonths % 12;
    const lastDayOfMonth = new Date(year, month + 1, 0).getDate();
    const day = Math.min(startDay, lastDayOfMonth);
    return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  const daysPerPeriod = frequency === "semanal" ? 7 : 15;
  const date = new Date(startYear, startMonth, startDay, 12, 0, 0);
  date.setDate(startDay + daysPerPeriod * step);
  return formatDateForDB(date);
}

function toDateKey(year: number, monthZeroBased: number, day: number): number {
  return year * 10000 + (monthZeroBased + 1) * 100 + day;
}

export function generatePaymentDates(
  startDate: Date,
  frequency: Frequency | string,
  count: number,
  rule?: PaymentDayRule
): string[] {
  const n = Math.floor(Number(count));
  if (isNaN(startDate.getTime()) || isNaN(n) || n <= 0) return [];

  const normalizedFreq = String(frequency || "mensual").toLowerCase() as Frequency;
  const startYear = startDate.getFullYear();
  const startMonth = startDate.getMonth();
  const startDay = startDate.getDate();

  if (normalizedFreq === "quincenal" && rule?.type === "quincenal") {
    const [rawD1, rawD2] = [...rule.days].sort((a, b) => a - b);
    const d1 = Math.max(1, Math.min(27, Math.floor(rawD1)));
    const d2 = Math.max(d1 + 1, Math.min(31, Math.floor(rawD2)));
    const startKey = toDateKey(startYear, startMonth, startDay);
    const dates: string[] = [];
    let skipped = false;

    for (let monthOffset = 0; dates.length < n && monthOffset < n * 2 + 12; monthOffset++) {
      const totalMonths = startMonth + monthOffset;
      const year = startYear + Math.floor(totalMonths / 12);
      const month = totalMonths % 12;
      const lastDay = new Date(year, month + 1, 0).getDate();

      const candidates = [Math.min(d1, lastDay), Math.min(d2, lastDay)];
      for (const day of candidates) {
        if (dates.length >= n) break;
        const candidateKey = toDateKey(year, month, day);
        if (candidateKey > startKey) {
          if (rule.skipFirst && !skipped) {
            skipped = true;
            continue;
          }
          dates.push(
            `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
          );
        }
      }
    }
    return dates;
  }

  if (normalizedFreq === "semanal" && rule?.type === "semanal") {
    const targetWeekday = ((Math.floor(rule.weekday) % 7) + 7) % 7;
    const startWeekday = startDate.getDay();
    const diff = (targetWeekday - startWeekday + 7) % 7;
    let firstOffset = diff === 0 ? 7 : diff;
    if (rule.skipFirst) {
      firstOffset += 7;
    }

    const dates: string[] = [];
    for (let i = 0; i < n; i++) {
      const d = new Date(startYear, startMonth, startDay, 12, 0, 0);
      d.setDate(startDay + firstOffset + i * 7);
      dates.push(formatDateForDB(d));
    }
    return dates;
  }

  const dates: string[] = [];
  for (let i = 1; i <= n; i++) {
    dates.push(addRecurringPeriod(startYear, startMonth, startDay, normalizedFreq, i));
  }
  return dates;
}

export function generateAmortizationSchedule(
  principal: number,
  annualInterestRate: number,
  totalPayments: number,
  frequency: Frequency | string,
  startDate: Date,
  paymentDayRule?: PaymentDayRule
): PaymentScheduleRow[] {
  const n = Math.floor(Number(totalPayments));
  if (isNaN(principal) || principal <= 0 || isNaN(n) || n <= 0) {
    return [];
  }

  const normalizedFreq = String(frequency || "mensual").toLowerCase() as Frequency;
  const periodsPerYear =
    normalizedFreq === "semanal"
      ? 52
      : normalizedFreq === "quincenal"
      ? 24
      : 12;

  const safeRate = isNaN(annualInterestRate) || annualInterestRate < 0 ? 0 : annualInterestRate;
  const periodicRate = safeRate / 100 / periodsPerYear;

  const paymentExact =
    periodicRate === 0
      ? principal / n
      : (principal * (periodicRate * Math.pow(1 + periodicRate, n))) /
        (Math.pow(1 + periodicRate, n) - 1);

  let balanceCents = Math.round(principal * 100);
  const paymentCents = Math.round(paymentExact * 100);
  const schedule: PaymentScheduleRow[] = [];
  const paymentDates = generatePaymentDates(
    startDate,
    normalizedFreq,
    n,
    paymentDayRule
  );

  for (let i = 1; i <= n; i++) {
    const interestCents =
      periodicRate === 0 ? 0 : Math.round(balanceCents * periodicRate);
    let principalCents =
      i === n
        ? balanceCents
        : Math.min(Math.max(0, paymentCents - interestCents), balanceCents);
    let remainingBalanceCents = balanceCents - principalCents;

    if (i === n) {
      principalCents = balanceCents;
      remainingBalanceCents = 0;
    }

    const balance = balanceCents / 100;
    const interestPayment = interestCents / 100;
    const principalPayment = principalCents / 100;
    const remainingBalance = remainingBalanceCents / 100;
    const payment = (principalCents + interestCents) / 100;

    schedule.push({
      numero_cuota: i,
      saldo_capital_inicial: balance.toFixed(2),
      pago_capital: principalPayment.toFixed(2),
      pago_interes: interestPayment.toFixed(2),
      monto_cuota: payment.toFixed(2),
      saldo_capital_final: remainingBalance.toFixed(2),
      fecha_limite: paymentDates[i - 1],
    });

    balanceCents = remainingBalanceCents;
  }

  return schedule;
}

export function generateReditosSchedule(
  principal: number,
  monthlyInterestRate: number,
  numberOfPeriodsToProject: number,
  frequency: Frequency | string,
  startDate: Date,
  paymentDayRule?: PaymentDayRule
): PaymentScheduleRow[] {
  const periods = Math.floor(Number(numberOfPeriodsToProject));
  if (isNaN(principal) || principal <= 0 || isNaN(periods) || periods <= 0) {
    return [];
  }

  const normalizedFreq = String(frequency || "mensual").toLowerCase();
  if (
    normalizedFreq !== "mensual" &&
    normalizedFreq !== "quincenal" &&
    normalizedFreq !== "semanal"
  ) {
    throw new Error(`Unknown frequency: ${frequency}`);
  }

  const safeRate =
    isNaN(monthlyInterestRate) || monthlyInterestRate < 0
      ? 0
      : monthlyInterestRate;
  const periodicRate = safeRate / 100;
  const schedule: PaymentScheduleRow[] = [];
  const paymentDates = generatePaymentDates(
    startDate,
    normalizedFreq,
    periods,
    paymentDayRule
  );

  for (let i = 1; i <= periods; i++) {
    const interestPayment = parseFloat((principal * periodicRate).toFixed(2));

    schedule.push({
      numero_cuota: i,
      saldo_capital_inicial: principal.toFixed(2),
      pago_capital: "0.00",
      pago_interes: interestPayment.toFixed(2),
      monto_cuota: interestPayment.toFixed(2),
      saldo_capital_final: principal.toFixed(2),
      fecha_limite: paymentDates[i - 1],
    });
  }

  return schedule;
}

export function toTitleCaseWord(word: string): string {
  if (!word) return word;
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}
