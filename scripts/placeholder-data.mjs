// Realistic placeholder data for testing all 12 tables + v_resumen_inversionista view.
// Used only when running: npm run db:seed (node scripts/init-db.mjs --sample)
//
// Accounting reconciliation across sample data:
// - Carlos Ruiz:   +$50,000.00 depósito - $6,000.00 Préstamo #1 + $975.29 retorno capital = $44,975.29 disponible
//                  Capital invertido: $5,024.71 | Balance total: $50,000.00 | Ganancias pagadas: $42.00
// - Ana Gómez:     +$75,000.00 depósito - $4,000.00 Préstamo #1 - $5,000.00 Préstamo #3 = $66,000.00 disponible
//                  Capital invertido: $8,349.81 ($3,349.81 + $5,000.00) | Pendiente por liquidar: $682.19
// - Roberto Méndez:+$30,000.00 depósito - $15,000.00 Préstamo #2 = $15,000.00 disponible
//                  Capital invertido: $15,000.00 | Balance total: $30,000.00

export const sampleAdminUser = {
  nombre_completo: "Administrador Prueba",
  email: "admin@prestamos.test",
  password: "Admin1234!",
};

export const sampleTiposPrestamo = [
  {
    nombre: "Reditos",
    descripcion:
      "Préstamo con pagos periódicos de interés fijo sobre el saldo capital vigente.",
  },
  {
    nombre: "Financiamiento",
    descripcion:
      "Préstamo con cuotas fijas que amortizan capital e intereses en cada periodo.",
  },
];

export const sampleInversionistas = [
  {
    nombre_completo: "Carlos Ruiz",
    email: "carlos.ruiz@example.com",
    fecha_registro: "2026-01-10",
    // 50,000.00 depósito - 6,000.00 inversión + 975.29 retorno capital = 44,975.29
    saldo: 44975.29,
    deposito_inicial: {
      monto: 50000.0,
      fecha: "2026-01-10",
      metodo_de_pago: "transferencia",
      referencia: "DEP-CR-001",
      notas: "Depósito inicial de capital",
    },
  },
  {
    nombre_completo: "Ana Gómez",
    email: "ana.gomez@example.com",
    fecha_registro: "2026-02-15",
    // 75,000.00 depósito - 4,000.00 préstamo #1 - 5,000.00 préstamo #3 = 66,000.00
    saldo: 66000.0,
    deposito_inicial: {
      monto: 75000.0,
      fecha: "2026-02-15",
      metodo_de_pago: "transferencia",
      referencia: "DEP-AG-001",
      notas: "Depósito inicial de capital",
    },
  },
  {
    nombre_completo: "Roberto Méndez",
    email: "roberto.mendez@example.com",
    fecha_registro: "2026-03-01",
    // 30,000.00 depósito - 15,000.00 préstamo #2 = 15,000.00
    saldo: 15000.0,
    deposito_inicial: {
      monto: 30000.0,
      fecha: "2026-03-01",
      metodo_de_pago: "transferencia",
      referencia: "DEP-RM-001",
      notas: "Depósito inicial de capital",
    },
  },
];

export const sampleIntermediarios = [
  {
    nombre_completo: "Luis Fernández",
    email: "luis.fernandez@example.com",
    nro_telefono: "555-123-4567",
  },
  {
    nombre_completo: "Marta López",
    email: "marta.lopez@example.com",
    nro_telefono: "555-987-6543",
  },
];

export const sampleAvales = [
  {
    nombre_completo: "Miguel Torres",
    nro_telefono: "555-246-8135",
    domicilio: "Av. Reforma 210, Col. Centro",
    domicilio_laboral: "Torre Norte Piso 4, Oficina 402",
    link_comprobante: "",
    ocupacion: "Contador",
  },
  {
    nombre_completo: "Elena Ramírez",
    nro_telefono: "555-135-7246",
    domicilio: "Calle Juárez 88, Col. Roma",
    domicilio_laboral: "Plaza Central Local 12",
    link_comprobante: "",
    ocupacion: "Comerciante",
  },
];

export const sampleClientes = [
  {
    nombre_completo: "José Martínez",
    nro_telefono: "555-111-2233",
    direccion: "Calle Insurgentes 123, Col. Del Valle",
    email: "jose.martinez@example.com",
    ocupacion: "Ingeniero de Software",
    domicilio_laboral: "Parque Tecnológico Edificio B",
    link_comprobante: "",
  },
  {
    nombre_completo: "Paula Álvarez",
    nro_telefono: "555-444-5566",
    direccion: "Av. Universidad 456, Col. Narvarte",
    email: "paula.alvarez@example.com",
    ocupacion: "Arquitecta",
    domicilio_laboral: "Despacho Creativo SA, Piso 2",
    link_comprobante: "",
  },
  {
    nombre_completo: "Diego Morales",
    nro_telefono: "555-777-8899",
    direccion: "Calle Morelos 78, Col. Juárez",
    email: null, // Intentionally null to test optional email
    ocupacion: "Comerciante",
    domicilio_laboral: "Mercado Central Local 45",
    link_comprobante: "",
  },
];

// Loans reference entities by email/name (resolved to real DB IDs at seed time)
export const samplePrestamos = [
  {
    key: "financiamiento_mensual",
    cliente_nombre: "José Martínez",
    tipo_nombre: "Financiamiento",
    intermediario_nombre: "Luis Fernández",
    tipo_comision_intermediario: "porcentaje_interes",
    valor_comision_intermediario: 0.1, // 10% del interés de cada pago
    aval_nombre: "Miguel Torres",
    monto: 10000.0,
    tasa_interes: 0.12, // 12% anual (1% mensual)
    periodicidad: "Mensual",
    plazo: 6,
    saldo: 8374.52, // After Cuota #1 capital payment ($1,625.48)
    fecha_inicio: "2026-10-01",
    fecha_fin: "2027-04-01",
    inversionistas: [
      {
        inversionista_email: "carlos.ruiz@example.com",
        monto_invertido: 6000.0, // 60% del préstamo
        saldo_invertido: 5024.71, // 6,000.00 - 975.29 capital cuota #1
        ganancia_inversionista: 0.7,
        ganancia_administrador: 0.3,
      },
      {
        inversionista_email: "ana.gomez@example.com",
        monto_invertido: 4000.0, // 40% del préstamo
        saldo_invertido: 3349.81, // 4,000.00 - 650.19 capital cuota #1
        ganancia_inversionista: 0.8,
        ganancia_administrador: 0.2,
      },
    ],
    // Cuota 1 paid on time (green row); Cuotas 2–6 pending
    cronograma: [
      {
        numero_cuota: 1,
        fecha_limite: "2026-11-01",
        saldo_capital_inicial: 10000.0,
        pago_capital: 1625.48,
        pago_interes: 100.0,
        monto_cuota: 1725.48,
        saldo_capital_final: 8374.52,
        estado: "pagado",
        pago: {
          metodo_de_pago: "transferencia",
          monto_total: 1725.48,
          monto_capital: 1625.48,
          monto_interes: 100.0,
          fecha: "2026-11-01",
          // Interés $100.00: Carlos $42.00 + Ana $32.00 + Luis $10.00 + Admin neto $16.00 = $100.00
          // Capital $1,625.48: Carlos $975.29 (60%) + Ana $650.19 (40%) = $1,625.48
          beneficiarios: [
            {
              tipo_beneficiario: "inversionista",
              inversionista_email: "carlos.ruiz@example.com",
              monto_capital: 975.29,
              monto_ganancia: 42.0,
              monto_total: 1017.29,
              estado: "mixto",
              destino_capital: "saldo",
              destino_ganancia: "pagado",
              metodo_de_pago: "transferencia",
              fecha_pago: "2026-11-02",
              referencia: "LIQ-CR-001",
              notas: "Capital devuelto al saldo disponible; ganancia transferida",
            },
            {
              tipo_beneficiario: "inversionista",
              inversionista_email: "ana.gomez@example.com",
              monto_capital: 650.19,
              monto_ganancia: 32.0,
              monto_total: 682.19,
              estado: "pendiente",
              destino_capital: null,
              destino_ganancia: null,
              metodo_de_pago: "",
              fecha_pago: null,
              referencia: "",
              notas: "Pendiente de liquidar cuota #1",
            },
            {
              tipo_beneficiario: "intermediario",
              intermediario_nombre: "Luis Fernández",
              monto_capital: 0.0,
              monto_ganancia: 10.0,
              monto_total: 10.0,
              estado: "pendiente",
              destino_capital: "no_aplica",
              destino_ganancia: null,
              metodo_de_pago: "",
              fecha_pago: null,
              referencia: "",
              notas: "Comisión 10% sobre interés de cuota #1",
            },
          ],
        },
      },
      {
        numero_cuota: 2,
        fecha_limite: "2026-12-01",
        saldo_capital_inicial: 8374.52,
        pago_capital: 1641.73,
        pago_interes: 83.75,
        monto_cuota: 1725.48,
        saldo_capital_final: 6732.79,
        estado: "pendiente",
      },
      {
        numero_cuota: 3,
        fecha_limite: "2027-01-01",
        saldo_capital_inicial: 6732.79,
        pago_capital: 1658.15,
        pago_interes: 67.33,
        monto_cuota: 1725.48,
        saldo_capital_final: 5074.64,
        estado: "pendiente",
      },
      {
        numero_cuota: 4,
        fecha_limite: "2027-02-01",
        saldo_capital_inicial: 5074.64,
        pago_capital: 1674.73,
        pago_interes: 50.75,
        monto_cuota: 1725.48,
        saldo_capital_final: 3399.91,
        estado: "pendiente",
      },
      {
        numero_cuota: 5,
        fecha_limite: "2027-03-01",
        saldo_capital_inicial: 3399.91,
        pago_capital: 1691.48,
        pago_interes: 34.0,
        monto_cuota: 1725.48,
        saldo_capital_final: 1708.43,
        estado: "pendiente",
      },
      {
        numero_cuota: 6,
        fecha_limite: "2027-04-01",
        saldo_capital_inicial: 1708.43,
        pago_capital: 1708.43,
        pago_interes: 17.08,
        monto_cuota: 1725.51,
        saldo_capital_final: 0.0,
        estado: "pendiente",
      },
    ],
  },
  {
    key: "reditos_mensual",
    cliente_nombre: "Paula Álvarez",
    tipo_nombre: "Reditos",
    intermediario_nombre: "Marta López",
    tipo_comision_intermediario: "primera_cuota_interes",
    valor_comision_intermediario: null, // 100% del interés de la cuota #1
    aval_nombre: "Elena Ramírez",
    monto: 15000.0,
    tasa_interes: 0.05, // 5% mensual
    periodicidad: "Mensual",
    plazo: 0,
    saldo: 15000.0,
    fecha_inicio: "2026-10-15",
    fecha_fin: null,
    inversionistas: [
      {
        inversionista_email: "roberto.mendez@example.com",
        monto_invertido: 15000.0,
        saldo_invertido: 15000.0,
        ganancia_inversionista: 0.75,
        ganancia_administrador: 0.25,
      },
    ],
    // Cuota 1 paid 3 days late (yellow row); Cuotas 2–6 pending
    cronograma: [
      {
        numero_cuota: 1,
        fecha_limite: "2026-11-15",
        saldo_capital_inicial: 15000.0,
        pago_capital: 0.0,
        pago_interes: 750.0,
        monto_cuota: 750.0,
        saldo_capital_final: 15000.0,
        estado: "pagado",
        pago: {
          metodo_de_pago: "efectivo",
          monto_total: 750.0,
          monto_capital: 0.0,
          monto_interes: 750.0,
          fecha: "2026-11-18",
          // Regla Réditos: 100% del interés de cuota #1 corresponde al intermediario;
          // inversionista y administrador reciben $0 de interés en cuota #1.
          beneficiarios: [
            {
              tipo_beneficiario: "intermediario",
              intermediario_nombre: "Marta López",
              monto_capital: 0.0,
              monto_ganancia: 750.0,
              monto_total: 750.0,
              estado: "pagado",
              destino_capital: "no_aplica",
              destino_ganancia: "pagado",
              metodo_de_pago: "efectivo",
              fecha_pago: "2026-11-19",
              referencia: "COM-ML-001",
              notas: "Comisión primera cuota de interés (Réditos)",
            },
          ],
        },
      },
      {
        numero_cuota: 2,
        fecha_limite: "2026-12-15",
        saldo_capital_inicial: 15000.0,
        pago_capital: 0.0,
        pago_interes: 750.0,
        monto_cuota: 750.0,
        saldo_capital_final: 15000.0,
        estado: "pendiente",
      },
      {
        numero_cuota: 3,
        fecha_limite: "2027-01-15",
        saldo_capital_inicial: 15000.0,
        pago_capital: 0.0,
        pago_interes: 750.0,
        monto_cuota: 750.0,
        saldo_capital_final: 15000.0,
        estado: "pendiente",
      },
      {
        numero_cuota: 4,
        fecha_limite: "2027-02-15",
        saldo_capital_inicial: 15000.0,
        pago_capital: 0.0,
        pago_interes: 750.0,
        monto_cuota: 750.0,
        saldo_capital_final: 15000.0,
        estado: "pendiente",
      },
      {
        numero_cuota: 5,
        fecha_limite: "2027-03-15",
        saldo_capital_inicial: 15000.0,
        pago_capital: 0.0,
        pago_interes: 750.0,
        monto_cuota: 750.0,
        saldo_capital_final: 15000.0,
        estado: "pendiente",
      },
      {
        numero_cuota: 6,
        fecha_limite: "2027-04-15",
        saldo_capital_inicial: 15000.0,
        pago_capital: 0.0,
        pago_interes: 750.0,
        monto_cuota: 750.0,
        saldo_capital_final: 15000.0,
        estado: "pendiente",
      },
    ],
  },
  {
    key: "financiamiento_quincenal",
    cliente_nombre: "Diego Morales",
    tipo_nombre: "Financiamiento",
    intermediario_nombre: null, // Tests nullable intermediario
    tipo_comision_intermediario: null,
    valor_comision_intermediario: null,
    aval_nombre: null, // Tests nullable aval
    monto: 5000.0,
    tasa_interes: 0.24, // 24% anual (1% quincenal)
    periodicidad: "Quincenal",
    dias_pago: "1,16",
    plazo: 4,
    saldo: 5000.0,
    fecha_inicio: "2026-12-01",
    fecha_fin: "2027-02-01",
    inversionistas: [
      {
        inversionista_email: "ana.gomez@example.com",
        monto_invertido: 5000.0,
        saldo_invertido: 5000.0,
        ganancia_inversionista: 0.8,
        ganancia_administrador: 0.2,
      },
    ],
    // All 4 installments pending (ready to test registering payments)
    cronograma: [
      {
        numero_cuota: 1,
        fecha_limite: "2026-12-16",
        saldo_capital_inicial: 5000.0,
        pago_capital: 1231.41,
        pago_interes: 50.0,
        monto_cuota: 1281.41,
        saldo_capital_final: 3768.59,
        estado: "pendiente",
      },
      {
        numero_cuota: 2,
        fecha_limite: "2027-01-01",
        saldo_capital_inicial: 3768.59,
        pago_capital: 1243.72,
        pago_interes: 37.69,
        monto_cuota: 1281.41,
        saldo_capital_final: 2524.87,
        estado: "pendiente",
      },
      {
        numero_cuota: 3,
        fecha_limite: "2027-01-16",
        saldo_capital_inicial: 2524.87,
        pago_capital: 1256.16,
        pago_interes: 25.25,
        monto_cuota: 1281.41,
        saldo_capital_final: 1268.71,
        estado: "pendiente",
      },
      {
        numero_cuota: 4,
        fecha_limite: "2027-02-01",
        saldo_capital_inicial: 1268.71,
        pago_capital: 1268.71,
        pago_interes: 12.69,
        monto_cuota: 1281.4,
        saldo_capital_final: 0.0,
        estado: "pendiente",
      },
    ],
  },
];
