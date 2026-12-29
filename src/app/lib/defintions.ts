export type Usuario = {
  id: number;
  nombre_completo: string;
  email: string;
  password?: string;
  created_at: string | Date;
  updated_at: string | Date;
};

export type Inversionista = {
  id: number;
  nombre_completo: string;
  email: string | null;
  fecha_registro: string | Date | null;
  saldo: string;
  // Live capital summary fields joined from v_resumen_inversionista
  saldo_disponible?: string;
  capital_invertido?: string;
  balance_total?: string;
  pendiente_por_liquidar?: string;
  ganancias_pagadas?: string;
  ganancias_reinvertidas?: string;
  total_depositado?: string;
  total_retirado?: string;
  created_at: string | Date;
  updated_at: string | Date;
};

export type Intermediario = {
  id: number;
  nombre_completo: string;
  email: string | null;
  nro_telefono: string;
  created_at: string | Date;
  updated_at: string | Date;
};

export type Frequency = "semanal" | "quincenal" | "mensual";

export type PaymentDayRule =
  | { type: "mensual" }
  | { type: "quincenal"; days: [number, number]; skipFirst?: boolean }
  | { type: "semanal"; weekday: number; skipFirst?: boolean };

export type TipoComisionIntermediario =
  | "primera_cuota_interes"
  | "porcentaje_interes"
  | "porcentaje_monto"
  | "monto_fijo";

export type Prestamo = {
  id: number;
  id_cliente: number;
  id_tipo_prestamo: number;
  id_intermediario: number | null;
  id_aval: number | null;
  monto: string;
  tasa_interes: string;
  periodicidad: string;
  plazo: number;
  saldo: string;
  fecha_inicio: string | Date;
  fecha_fin: string | Date | null;
  dias_pago?: string | null;
  tipo_comision_intermediario?: TipoComisionIntermediario | null;
  valor_comision_intermediario?: string | null;
  ultimo_pago?: string | Date | null;
  cliente_nombre?: string | null;
  tipo_prestamo_nombre?: string | null;
  created_at: string | Date;
  updated_at: string | Date;
};

export type PrestamoInversionista = {
  id_prestamo: number;
  id_inversionista: number;
  monto_invertido: string;
  saldo_invertido?: string;
  ganancia_inversionista: string;
  ganancia_administrador: string;
  nombre_completo?: string;
  email?: string | null;
};

export type Cliente = {
  id: number;
  nombre_completo: string;
  email: string | null;
  nro_telefono: string;
  direccion: string;
  ocupacion: string;
  domicilio_laboral: string;
  link_comprobante: string;
  created_at: string | Date;
  updated_at: string | Date;
};

export type TipoPrestamo = {
  id: number;
  nombre: string;
  descripcion: string;
};

export type Pago = {
  id: number;
  id_prestamo: number;
  metodo_de_pago: string;
  monto_capital: string;
  monto_interes: string;
  monto_total: string;
  fecha: string | Date;
  created_at: string | Date;
  updated_at: string | Date;
};

export type Aval = {
  id: number;
  nombre_completo: string;
  nro_telefono: string;
  domicilio: string;
  domicilio_laboral: string;
  link_comprobante: string;
  ocupacion: string;
  created_at: string | Date;
  updated_at: string | Date;
};

export type PrestamoInversionistaWithDetails = {
  id_inversionista: number;
  inversionista: Inversionista;
  monto_invertido: string;
  saldo_invertido?: string;
  ganancia_inversionista: string;
  ganancia_administrador: string;
};

export interface Result {
  totalToPay: string;
  paymentPerPeriod: string;
}

export type PaymentScheduleRow = {
  numero_cuota: number;
  saldo_capital_inicial: string;
  pago_capital: string;
  pago_interes: string;
  monto_cuota: string;
  saldo_capital_final: string;
  fecha_limite: string;
};

export type Estatus = "pendiente" | "pagado" | "atrasado" | "abonado" | "cancelado";

export type CronogramaPagos = {
  id: number;
  id_prestamo: number;
  id_pago: number | null;
  numero_cuota: number;
  fecha_limite: string | Date;
  saldo_capital_inicial: string;
  pago_capital: string;
  pago_interes: string;
  monto_cuota: string;
  saldo_capital_final: string;
  estado: Estatus;
};

export type TipoBeneficiario = "inversionista" | "intermediario";

export type EstadoPagoBeneficiario =
  | "pendiente"
  | "pagado"
  | "reinvirtio"
  | "mixto"
  | "cancelado";

export type DestinoFondo = "pagado" | "saldo" | "no_aplica";

export type PagoBeneficiario = {
  id: number;
  id_prestamo: number;
  id_pago: number | null;
  tipo_beneficiario: TipoBeneficiario;
  id_inversionista: number | null;
  id_intermediario: number | null;
  monto_capital: string;
  monto_ganancia: string;
  monto_total: string;
  estado: EstadoPagoBeneficiario;
  destino_capital: DestinoFondo | null;
  destino_ganancia: DestinoFondo | null;
  metodo_de_pago: string;
  fecha_pago: string | Date | null;
  referencia: string;
  notas: string;
  created_at: string | Date;
  updated_at: string | Date;
  // Joined context fields
  beneficiario_nombre?: string;
  cliente_nombre?: string;
  tipo_prestamo_nombre?: string;
  pago_fecha?: string | Date | null;
  numero_cuota?: number | null;
};

export type TipoMovimientoInversionista =
  | "deposito"
  | "retiro"
  | "inversion_prestamo"
  | "retorno_capital"
  | "reinversion_ganancia"
  | "ajuste";

export type MovimientoInversionista = {
  id: number;
  id_inversionista: number;
  id_prestamo: number | null;
  id_pago: number | null;
  id_pago_beneficiario: number | null;
  tipo: TipoMovimientoInversionista;
  monto: string;
  metodo_de_pago: string;
  referencia: string;
  fecha: string | Date;
  notas: string;
  created_at: string | Date;
  inversionista_nombre?: string;
  cliente_nombre?: string | null;
};

export type AuditAccion =
  | "crear"
  | "editar"
  | "eliminar"
  | "registrar_pago"
  | "liquidar"
  | "revertir"
  | "cancelar"
  | "deposito"
  | "retiro"
  | "ajuste";

export type AuditEntidad =
  | "prestamo"
  | "pago"
  | "pago_beneficiario"
  | "movimiento_inversionista"
  | "cliente"
  | "inversionista"
  | "intermediario"
  | "aval"
  | "usuario";

export type AuditLogEntry = {
  id: number;
  id_usuario: number | null;
  usuario_nombre: string;
  usuario_email: string;
  accion: AuditAccion | string;
  entidad: AuditEntidad | string;
  entidad_id: number | null;
  descripcion: string;
  detalles: Record<string, unknown> | null;
  created_at: string | Date;
};

export type PrestamoDetailBundle = {
  prestamo: Prestamo;
  tipo_prestamo_nombre: string;
  cliente: Cliente | null;
  aval: Aval | null;
  intermediario: Intermediario | null;
  inversionistas: PrestamoInversionista[];
  cronograma: CronogramaPagos[];
  pagos: Pago[];
  liquidaciones: PagoBeneficiario[];
};
