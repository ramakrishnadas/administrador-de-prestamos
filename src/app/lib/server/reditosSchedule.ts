import type { VercelPoolClient } from "@vercel/postgres";
import type { Frequency } from "../defintions";
import { generateReditosSchedule } from "../helpers";

function parseDateSafe(input: string | Date): Date {
  if (input instanceof Date) {
    return new Date(
      input.getUTCFullYear(),
      input.getUTCMonth(),
      input.getUTCDate(),
      12,
      0,
      0
    );
  }
  const str = String(input);
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    return new Date(year, month - 1, day, 12, 0, 0);
  }
  const fallback = new Date(str);
  if (isNaN(fallback.getTime())) {
    throw new Error(`Fecha inválida: ${str}`);
  }
  return new Date(
    fallback.getUTCFullYear(),
    fallback.getUTCMonth(),
    fallback.getUTCDate(),
    12,
    0,
    0
  );
}

function normalizeFrequency(value: string | null | undefined): Frequency {
  const lower = String(value ?? "mensual").trim().toLowerCase();
  if (lower === "semanal" || lower === "quincenal" || lower === "mensual") {
    return lower;
  }
  return "mensual";
}

export async function updateReditosFutureSchedule(
  client: VercelPoolClient,
  id_prestamo: number
) {
  const datosPrestamo = await client.sql`
    SELECT saldo, tasa_interes, periodicidad, fecha_inicio
    FROM prestamo
    WHERE id = ${id_prestamo};
  `;

  if (datosPrestamo.rows.length === 0) {
    throw new Error("Préstamo no encontrado al actualizar cronograma");
  }

  const { saldo, tasa_interes, periodicidad, fecha_inicio } =
    datosPrestamo.rows[0];

  const nuevoSaldoNum = parseFloat(String(saldo));
  const tasaNum = parseFloat(String(tasa_interes));
  const nuevoInteres = parseFloat((nuevoSaldoNum * tasaNum).toFixed(2));

  const pendingResult = await client.sql`
    SELECT COUNT(*)::int AS count
    FROM cronograma_pagos
    WHERE id_prestamo = ${id_prestamo} AND estado = 'pendiente';
  `;

  const pendingCount = Number(pendingResult.rows[0]?.count ?? 0);

  if (pendingCount > 0) {
    await client.sql`
      UPDATE cronograma_pagos
      SET
        saldo_capital_inicial = ${nuevoSaldoNum},
        pago_interes = ${nuevoInteres},
        monto_cuota = ${nuevoInteres},
        saldo_capital_final = ${nuevoSaldoNum}
      WHERE id_prestamo = ${id_prestamo} AND estado = 'pendiente';
    `;
  } else {
    await createNewReditosSchedules(
      client,
      id_prestamo,
      nuevoSaldoNum,
      tasaNum,
      normalizeFrequency(periodicidad),
      fecha_inicio
    );
  }
}

async function createNewReditosSchedules(
  client: VercelPoolClient,
  id_prestamo: number,
  nuevoSaldo: number,
  tasa_interes: number,
  periodicidad: Frequency,
  nuevaFechaInicio: string | Date
) {
  const startDate = parseDateSafe(nuevaFechaInicio);

  const lastSchedule = await client.sql`
    SELECT numero_cuota, fecha_limite
    FROM cronograma_pagos
    WHERE id_prestamo = ${id_prestamo}
    ORDER BY numero_cuota DESC
    LIMIT 1;
  `;

  const nextCuotaNumber =
    lastSchedule.rows.length > 0
      ? Number(lastSchedule.rows[0].numero_cuota) + 1
      : 1;

  let effectiveStartDate = startDate;
  if (lastSchedule.rows.length > 0 && lastSchedule.rows[0].fecha_limite) {
    effectiveStartDate = parseDateSafe(lastSchedule.rows[0].fecha_limite);
  }

  const newSchedules = generateReditosSchedule(
    nuevoSaldo,
    tasa_interes * 100,
    6,
    periodicidad,
    effectiveStartDate
  );

  for (let index = 0; index < newSchedules.length; index++) {
    const schedule = newSchedules[index];
    await client.sql`
      INSERT INTO cronograma_pagos (
        id_prestamo, numero_cuota, fecha_limite,
        saldo_capital_inicial, pago_capital, pago_interes,
        monto_cuota, saldo_capital_final, estado
      ) VALUES (
        ${id_prestamo},
        ${nextCuotaNumber + index},
        ${schedule.fecha_limite},
        ${parseFloat(schedule.saldo_capital_inicial)},
        ${parseFloat(schedule.pago_capital)},
        ${parseFloat(schedule.pago_interes)},
        ${parseFloat(schedule.monto_cuota)},
        ${parseFloat(schedule.saldo_capital_final)},
        'pendiente'
      );
    `;
  }
}
