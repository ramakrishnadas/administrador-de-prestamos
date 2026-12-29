import {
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
  PaymentScheduleRow,
  Prestamo,
  PrestamoInversionista,
  TipoComisionIntermediario,
  TipoMovimientoInversionista,
  TipoPrestamo,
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

export function formatCurrency(value: string | number | null | undefined): string {
  const num = typeof value === "number" ? value : parseFloat(String(value ?? "0"));
  const safe = isNaN(num) ? 0 : num;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(safe);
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

export function generateAmortizationSchedule(
  principal: number,
  annualInterestRate: number,
  totalPayments: number,
  frequency: Frequency | string,
  startDate: Date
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

  const startYear = startDate.getFullYear();
  const startMonth = startDate.getMonth();
  const startDay = startDate.getDate();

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

    const fechaLimite = addRecurringPeriod(
      startYear,
      startMonth,
      startDay,
      normalizedFreq,
      i
    );

    schedule.push({
      numero_cuota: i,
      saldo_capital_inicial: balance.toFixed(2),
      pago_capital: principalPayment.toFixed(2),
      pago_interes: interestPayment.toFixed(2),
      monto_cuota: payment.toFixed(2),
      saldo_capital_final: remainingBalance.toFixed(2),
      fecha_limite: fechaLimite,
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
  startDate: Date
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

  const startYear = startDate.getFullYear();
  const startMonth = startDate.getMonth();
  const startDay = startDate.getDate();

  for (let i = 1; i <= periods; i++) {
    const interestPayment = parseFloat((principal * periodicRate).toFixed(2));
    const formattedDate = addRecurringPeriod(
      startYear,
      startMonth,
      startDay,
      normalizedFreq,
      i
    );

    schedule.push({
      numero_cuota: i,
      saldo_capital_inicial: principal.toFixed(2),
      pago_capital: "0.00",
      pago_interes: interestPayment.toFixed(2),
      monto_cuota: interestPayment.toFixed(2),
      saldo_capital_final: principal.toFixed(2),
      fecha_limite: formattedDate,
    });
  }

  return schedule;
}

export function toTitleCaseWord(word: string): string {
  if (!word) return word;
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}
