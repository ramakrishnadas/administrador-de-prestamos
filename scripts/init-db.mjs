import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient, createPool } from "@vercel/postgres";
import bcrypt from "bcryptjs";
import {
  sampleAdminUser,
  sampleAvales,
  sampleClientes,
  sampleIntermediarios,
  sampleInversionistas,
  samplePrestamos,
  sampleTiposPrestamo,
} from "./placeholder-data.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(path.join(projectRoot, ".env.local"));
loadEnvFile(path.join(projectRoot, ".env"));

const args = new Set(process.argv.slice(2));
const shouldSeedSample = args.has("--sample");

async function runSchema(client) {
  const schemaPath = path.join(__dirname, "schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf8");
  await client.query(schemaSql);
  console.log(
    "✔ Schema applied (12 tables, indexes, v_resumen_inversionista view, and tipo_prestamo rows ready)."
  );
}

async function seedAdminUser(client) {
  const envEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const envPassword = process.env.SEED_ADMIN_PASSWORD;
  const envName = process.env.SEED_ADMIN_NAME?.trim() || "Administrador";

  if (envEmail && envPassword) {
    const hashed = await bcrypt.hash(envPassword, 10);
    await client.sql`
      INSERT INTO usuario (nombre_completo, email, password)
      VALUES (${envName}, ${envEmail}, ${hashed})
      ON CONFLICT (email) DO NOTHING;
    `;
    console.log(`✔ Admin user ensured: ${envEmail}`);
    return;
  }

  if (shouldSeedSample) {
    const hashed = await bcrypt.hash(sampleAdminUser.password, 10);
    await client.sql`
      INSERT INTO usuario (nombre_completo, email, password)
      VALUES (${sampleAdminUser.nombre_completo}, ${sampleAdminUser.email}, ${hashed})
      ON CONFLICT (email) DO NOTHING;
    `;
    console.log(
      `✔ Test admin user ensured: ${sampleAdminUser.email} / ${sampleAdminUser.password} (change or delete before production)`
    );
  } else {
    console.log(
      "ℹ No SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD set — skipped creating initial admin user."
    );
  }
}

async function seedSampleData(client) {
  // Ensure lookup types
  for (const tipo of sampleTiposPrestamo) {
    await client.sql`
      INSERT INTO tipo_prestamo (nombre, descripcion)
      VALUES (${tipo.nombre}, ${tipo.descripcion})
      ON CONFLICT (nombre) DO NOTHING;
    `;
  }

  // 1. Inversionistas
  for (const inv of sampleInversionistas) {
    await client.sql`
      INSERT INTO inversionista (nombre_completo, email, fecha_registro, saldo)
      VALUES (${inv.nombre_completo}, ${inv.email}, ${inv.fecha_registro}, ${inv.saldo})
      ON CONFLICT (email) DO NOTHING;
    `;
  }
  console.log(`✔ Seeded inversionista (${sampleInversionistas.length} sample records)`);

  // 2. Intermediarios
  for (const inter of sampleIntermediarios) {
    await client.sql`
      INSERT INTO intermediario (nombre_completo, email, nro_telefono)
      VALUES (${inter.nombre_completo}, ${inter.email}, ${inter.nro_telefono})
      ON CONFLICT (email) DO NOTHING;
    `;
  }
  console.log(`✔ Seeded intermediario (${sampleIntermediarios.length} sample records)`);

  // 3. Avales (no unique email column — check by nombre_completo + nro_telefono)
  for (const aval of sampleAvales) {
    const existing = await client.sql`
      SELECT id FROM aval
      WHERE nombre_completo = ${aval.nombre_completo}
        AND nro_telefono = ${aval.nro_telefono}
      LIMIT 1;
    `;
    if (existing.rows.length === 0) {
      await client.sql`
        INSERT INTO aval (nombre_completo, nro_telefono, domicilio, domicilio_laboral, link_comprobante, ocupacion)
        VALUES (${aval.nombre_completo}, ${aval.nro_telefono}, ${aval.domicilio}, ${aval.domicilio_laboral}, ${aval.link_comprobante}, ${aval.ocupacion});
      `;
    }
  }
  console.log(`✔ Seeded aval (${sampleAvales.length} sample records)`);

  // 4. Clientes (Diego Morales has null email, so check by nombre_completo + nro_telefono)
  for (const cli of sampleClientes) {
    const existing = await client.sql`
      SELECT id FROM cliente
      WHERE nombre_completo = ${cli.nombre_completo}
        AND nro_telefono = ${cli.nro_telefono}
      LIMIT 1;
    `;
    if (existing.rows.length === 0) {
      await client.sql`
        INSERT INTO cliente (nombre_completo, nro_telefono, direccion, email, ocupacion, domicilio_laboral, link_comprobante)
        VALUES (${cli.nombre_completo}, ${cli.nro_telefono}, ${cli.direccion}, ${cli.email}, ${cli.ocupacion}, ${cli.domicilio_laboral}, ${cli.link_comprobante});
      `;
    }
  }
  console.log(`✔ Seeded cliente (${sampleClientes.length} sample records)`);

  const invRows = (await client.sql`SELECT id, email FROM inversionista;`).rows;
  const invByEmail = new Map(invRows.map((r) => [r.email, r.id]));

  // 5. Opening deposits in movimiento_inversionista (only if table is empty)
  const existingMovs = await client.sql`SELECT COUNT(*)::int AS count FROM movimiento_inversionista;`;
  const shouldSeedMovements = Number(existingMovs.rows[0]?.count ?? 0) === 0;
  let totalMovements = 0;

  if (shouldSeedMovements) {
    for (const inv of sampleInversionistas) {
      if (!inv.deposito_inicial) continue;
      const idInv = invByEmail.get(inv.email);
      if (!idInv) continue;
      await client.sql`
        INSERT INTO movimiento_inversionista (
          id_inversionista, tipo, monto, metodo_de_pago, referencia, fecha, notas
        )
        VALUES (
          ${idInv}, 'deposito', ${inv.deposito_inicial.monto},
          ${inv.deposito_inicial.metodo_de_pago}, ${inv.deposito_inicial.referencia},
          ${inv.deposito_inicial.fecha}, ${inv.deposito_inicial.notas}
        );
      `;
      totalMovements += 1;
    }
  } else {
    console.log("ℹ Table 'movimiento_inversionista' already has data — skipping opening deposits.");
  }

  // 6. Préstamos + prestamo_inversionista + pago + cronograma_pagos + pago_beneficiario + movimientos
  // Only insert sample loans if prestamo table is empty so re-running stays idempotent
  const existingLoans = await client.sql`SELECT COUNT(*)::int AS count FROM prestamo;`;
  if (Number(existingLoans.rows[0]?.count ?? 0) > 0) {
    console.log(
      "ℹ Table 'prestamo' already has data — skipping sample loans/pagos/cronograma/pago_beneficiario."
    );
    return;
  }

  const tiposRows = (await client.sql`SELECT id, nombre FROM tipo_prestamo;`).rows;
  const clientesRows = (await client.sql`SELECT id, nombre_completo FROM cliente;`).rows;
  const interRows = (await client.sql`SELECT id, nombre_completo FROM intermediario;`).rows;
  const avalRows = (await client.sql`SELECT id, nombre_completo FROM aval;`).rows;

  const tipoByName = new Map(tiposRows.map((r) => [r.nombre, r.id]));
  const clienteByName = new Map(clientesRows.map((r) => [r.nombre_completo, r.id]));
  const interByName = new Map(interRows.map((r) => [r.nombre_completo, r.id]));
  const avalByName = new Map(avalRows.map((r) => [r.nombre_completo, r.id]));

  let totalPayouts = 0;

  for (const loan of samplePrestamos) {
    const idCliente = clienteByName.get(loan.cliente_nombre);
    const idTipo = tipoByName.get(loan.tipo_nombre);
    const idInter = loan.intermediario_nombre
      ? interByName.get(loan.intermediario_nombre) ?? null
      : null;
    const idAval = loan.aval_nombre
      ? avalByName.get(loan.aval_nombre) ?? null
      : null;

    if (!idCliente || !idTipo) {
      throw new Error(`Missing cliente or tipo_prestamo for sample loan ${loan.key}`);
    }

    const loanInsert = await client.sql`
      INSERT INTO prestamo (
        id_cliente, id_tipo_prestamo, id_intermediario, id_aval,
        monto, tasa_interes, periodicidad, plazo, saldo, fecha_inicio, fecha_fin,
        dias_pago, tipo_comision_intermediario, valor_comision_intermediario
      )
      VALUES (
        ${idCliente}, ${idTipo}, ${idInter}, ${idAval},
        ${loan.monto}, ${loan.tasa_interes}, ${loan.periodicidad}, ${loan.plazo},
        ${loan.saldo}, ${loan.fecha_inicio}, ${loan.fecha_fin},
        ${loan.dias_pago ?? null},
        ${loan.tipo_comision_intermediario ?? null},
        ${loan.valor_comision_intermediario ?? null}
      )
      RETURNING id;
    `;
    const loanId = loanInsert.rows[0].id;

    // Investors for this loan + inversion_prestamo movements
    for (const inv of loan.inversionistas) {
      const idInv = invByEmail.get(inv.inversionista_email);
      if (!idInv) {
        throw new Error(`Missing inversionista ${inv.inversionista_email}`);
      }
      await client.sql`
        INSERT INTO prestamo_inversionista (
          id_prestamo, id_inversionista, monto_invertido, saldo_invertido,
          ganancia_inversionista, ganancia_administrador
        )
        VALUES (
          ${loanId}, ${idInv}, ${inv.monto_invertido}, ${inv.saldo_invertido},
          ${inv.ganancia_inversionista}, ${inv.ganancia_administrador}
        );
      `;

      if (shouldSeedMovements) {
        await client.sql`
          INSERT INTO movimiento_inversionista (
            id_inversionista, id_prestamo, tipo, monto, fecha, notas
          )
          VALUES (
            ${idInv}, ${loanId}, 'inversion_prestamo', ${inv.monto_invertido},
            ${loan.fecha_inicio}, ${`Inversión en préstamo #${loanId} (${loan.cliente_nombre})`}
          );
        `;
        totalMovements += 1;
      }
    }

    // Payment schedule + linked payments + beneficiary payouts
    for (const cuota of loan.cronograma) {
      let idPago = null;
      if (cuota.pago) {
        const pagoInsert = await client.sql`
          INSERT INTO pago (
            id_prestamo, metodo_de_pago, monto_total,
            monto_capital, monto_interes, fecha
          )
          VALUES (
            ${loanId}, ${cuota.pago.metodo_de_pago}, ${cuota.pago.monto_total},
            ${cuota.pago.monto_capital}, ${cuota.pago.monto_interes}, ${cuota.pago.fecha}
          )
          RETURNING id;
        `;
        idPago = pagoInsert.rows[0].id;

        // Beneficiary payouts (1-to-1 per investor / intermediary for this client payment)
        for (const ben of cuota.pago.beneficiarios ?? []) {
          const isInv = ben.tipo_beneficiario === "inversionista";
          const idInv = isInv ? invByEmail.get(ben.inversionista_email) ?? null : null;
          const idBenefInter = !isInv
            ? interByName.get(ben.intermediario_nombre) ?? null
            : null;

          if (isInv && !idInv) {
            throw new Error(`Missing inversionista ${ben.inversionista_email} for payout`);
          }
          if (!isInv && !idBenefInter) {
            throw new Error(`Missing intermediario ${ben.intermediario_nombre} for payout`);
          }

          const pbInsert = await client.sql`
            INSERT INTO pago_beneficiario (
              id_prestamo, id_pago, tipo_beneficiario,
              id_inversionista, id_intermediario,
              monto_capital, monto_ganancia, monto_total,
              estado, destino_capital, destino_ganancia,
              metodo_de_pago, fecha_pago, referencia, notas
            )
            VALUES (
              ${loanId}, ${idPago}, ${ben.tipo_beneficiario},
              ${idInv}, ${idBenefInter},
              ${ben.monto_capital}, ${ben.monto_ganancia}, ${ben.monto_total},
              ${ben.estado}, ${ben.destino_capital ?? null}, ${ben.destino_ganancia ?? null},
              ${ben.metodo_de_pago ?? ""}, ${ben.fecha_pago ?? null},
              ${ben.referencia ?? ""}, ${ben.notas ?? ""}
            )
            RETURNING id;
          `;
          const pbId = pbInsert.rows[0].id;
          totalPayouts += 1;

          // Log balance movements when capital or profit was returned/reinvested to investor saldo
          if (shouldSeedMovements && isInv && idInv && (ben.estado === "reinvirtio" || ben.estado === "mixto")) {
            const movFecha = ben.fecha_pago ?? cuota.pago.fecha;
            if (ben.destino_capital === "saldo" && ben.monto_capital > 0) {
              await client.sql`
                INSERT INTO movimiento_inversionista (
                  id_inversionista, id_prestamo, id_pago, id_pago_beneficiario,
                  tipo, monto, referencia, fecha, notas
                )
                VALUES (
                  ${idInv}, ${loanId}, ${idPago}, ${pbId},
                  'retorno_capital', ${ben.monto_capital}, ${ben.referencia ?? ""},
                  ${movFecha}, ${`Retorno de capital cuota #${cuota.numero_cuota} préstamo #${loanId}`}
                );
              `;
              totalMovements += 1;
            }
            if (ben.destino_ganancia === "saldo" && ben.monto_ganancia > 0) {
              await client.sql`
                INSERT INTO movimiento_inversionista (
                  id_inversionista, id_prestamo, id_pago, id_pago_beneficiario,
                  tipo, monto, referencia, fecha, notas
                )
                VALUES (
                  ${idInv}, ${loanId}, ${idPago}, ${pbId},
                  'reinversion_ganancia', ${ben.monto_ganancia}, ${ben.referencia ?? ""},
                  ${movFecha}, ${`Reinversión de ganancia cuota #${cuota.numero_cuota} préstamo #${loanId}`}
                );
              `;
              totalMovements += 1;
            }
          }
        }
      }

      await client.sql`
        INSERT INTO cronograma_pagos (
          id_prestamo, id_pago, numero_cuota, fecha_limite,
          saldo_capital_inicial, pago_capital, pago_interes,
          monto_cuota, saldo_capital_final, estado
        )
        VALUES (
          ${loanId}, ${idPago}, ${cuota.numero_cuota}, ${cuota.fecha_limite},
          ${cuota.saldo_capital_inicial}, ${cuota.pago_capital}, ${cuota.pago_interes},
          ${cuota.monto_cuota}, ${cuota.saldo_capital_final}, ${cuota.estado}
        );
      `;
    }
  }

  console.log(
    `✔ Seeded prestamo (${samplePrestamos.length}), prestamo_inversionista, pago, cronograma_pagos, pago_beneficiario (${totalPayouts}), and movimiento_inversionista (${totalMovements})`
  );
}

async function main() {
  const nonPooledUrl = process.env.POSTGRES_URL_NON_POOLING;
  const pooledUrl = process.env.POSTGRES_URL;
  const connectionString = nonPooledUrl || pooledUrl;

  if (!connectionString) {
    console.error(
      "✖ Missing POSTGRES_URL_NON_POOLING / POSTGRES_URL in environment or .env"
    );
    process.exit(1);
  }

  const isPooled = !nonPooledUrl && connectionString.includes("-pooler.");
  const pool = isPooled ? createPool({ connectionString }) : null;
  const client = pool
    ? await pool.connect()
    : createClient({ connectionString });

  if (!pool) {
    await client.connect();
  }

  try {
    await client.sql`BEGIN`;
    await runSchema(client);
    await seedAdminUser(client);
    if (shouldSeedSample) {
      await seedSampleData(client);
    }
    await client.sql`COMMIT`;
    console.log("\n🎉 Database initialization completed successfully.");
  } catch (error) {
    try {
      await client.sql`ROLLBACK`;
    } catch {
      // ignore rollback error
    }
    console.error("✖ Error initializing database:", error);
    process.exitCode = 1;
  } finally {
    if (pool) {
      client.release();
      await pool.end();
    } else {
      await client.end();
    }
  }
}

main();
