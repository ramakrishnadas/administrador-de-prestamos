-- =============================================================================
-- Administrador de Préstamos — PostgreSQL Database Schema (v2)
-- Compatible with Vercel Postgres / Neon (PostgreSQL 15+)
-- Safe to run multiple times (idempotent CREATE TABLE / INDEX / VIEW)
-- =============================================================================

-- 1. Usuarios (autenticación NextAuth)
CREATE TABLE IF NOT EXISTS usuario (
  id SERIAL PRIMARY KEY,
  nombre_completo TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Inversionistas
-- `saldo` representa el capital disponible (no invertido) listo para invertir o retirar.
CREATE TABLE IF NOT EXISTS inversionista (
  id SERIAL PRIMARY KEY,
  nombre_completo TEXT NOT NULL,
  email TEXT UNIQUE,
  fecha_registro DATE NOT NULL DEFAULT CURRENT_DATE,
  saldo NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (saldo >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Intermediarios
CREATE TABLE IF NOT EXISTS intermediario (
  id SERIAL PRIMARY KEY,
  nombre_completo TEXT NOT NULL,
  email TEXT UNIQUE,
  nro_telefono TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Avales
CREATE TABLE IF NOT EXISTS aval (
  id SERIAL PRIMARY KEY,
  nombre_completo TEXT NOT NULL,
  nro_telefono TEXT NOT NULL,
  domicilio TEXT NOT NULL DEFAULT '',
  domicilio_laboral TEXT NOT NULL DEFAULT '',
  link_comprobante TEXT NOT NULL DEFAULT '',
  ocupacion TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Clientes
CREATE TABLE IF NOT EXISTS cliente (
  id SERIAL PRIMARY KEY,
  nombre_completo TEXT NOT NULL,
  nro_telefono TEXT NOT NULL,
  direccion TEXT NOT NULL DEFAULT '',
  email TEXT UNIQUE,
  ocupacion TEXT NOT NULL DEFAULT '',
  domicilio_laboral TEXT NOT NULL DEFAULT '',
  link_comprobante TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Tipos de Préstamo (requiere 'Reditos' y 'Financiamiento')
CREATE TABLE IF NOT EXISTS tipo_prestamo (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE,
  descripcion TEXT NOT NULL DEFAULT ''
);

-- 7. Préstamos
CREATE TABLE IF NOT EXISTS prestamo (
  id SERIAL PRIMARY KEY,
  id_cliente INT NOT NULL REFERENCES cliente(id),
  id_tipo_prestamo INT NOT NULL REFERENCES tipo_prestamo(id),
  id_intermediario INT REFERENCES intermediario(id) ON DELETE SET NULL,
  id_aval INT REFERENCES aval(id) ON DELETE SET NULL,
  monto NUMERIC(12, 2) NOT NULL CHECK (monto >= 0),
  tasa_interes NUMERIC(7, 4) NOT NULL CHECK (tasa_interes >= 0),
  periodicidad TEXT NOT NULL CHECK (periodicidad IN ('Indefinido', 'Semanal', 'Quincenal', 'Mensual')),
  plazo INT NOT NULL DEFAULT 0 CHECK (plazo >= 0),
  saldo NUMERIC(12, 2) NOT NULL CHECK (saldo >= 0),
  fecha_inicio DATE NOT NULL,
  fecha_fin DATE,
  dias_pago TEXT,
  tipo_comision_intermediario TEXT CHECK (
    tipo_comision_intermediario IN (
      'primera_cuota_interes',
      'porcentaje_interes',
      'porcentaje_monto',
      'monto_fijo'
    )
  ),
  valor_comision_intermediario NUMERIC(12, 4) CHECK (valor_comision_intermediario >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure v2 columns exist if upgrading from a v1 database
ALTER TABLE prestamo
  ADD COLUMN IF NOT EXISTS dias_pago TEXT;
ALTER TABLE prestamo
  ADD COLUMN IF NOT EXISTS tipo_comision_intermediario TEXT CHECK (
    tipo_comision_intermediario IN (
      'primera_cuota_interes',
      'porcentaje_interes',
      'porcentaje_monto',
      'monto_fijo'
    )
  );
ALTER TABLE prestamo
  ADD COLUMN IF NOT EXISTS valor_comision_intermediario NUMERIC(12, 4) CHECK (valor_comision_intermediario >= 0);

-- 8. Relación Préstamo <-> Inversionista
-- `monto_invertido`: capital original aportado al préstamo.
-- `saldo_invertido`: capital que sigue invertido (baja conforme el cliente paga capital).
CREATE TABLE IF NOT EXISTS prestamo_inversionista (
  id_prestamo INT NOT NULL REFERENCES prestamo(id) ON DELETE CASCADE,
  id_inversionista INT NOT NULL REFERENCES inversionista(id),
  monto_invertido NUMERIC(12, 2) NOT NULL CHECK (monto_invertido > 0),
  saldo_invertido NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (saldo_invertido >= 0 AND saldo_invertido <= monto_invertido),
  ganancia_inversionista NUMERIC(5, 4) NOT NULL CHECK (ganancia_inversionista >= 0 AND ganancia_inversionista <= 1),
  ganancia_administrador NUMERIC(5, 4) NOT NULL CHECK (ganancia_administrador >= 0 AND ganancia_administrador <= 1),
  PRIMARY KEY (id_prestamo, id_inversionista)
);

ALTER TABLE prestamo_inversionista
  ADD COLUMN IF NOT EXISTS saldo_invertido NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (saldo_invertido >= 0 AND saldo_invertido <= monto_invertido);

-- 9. Pagos realizados por clientes
CREATE TABLE IF NOT EXISTS pago (
  id SERIAL PRIMARY KEY,
  id_prestamo INT NOT NULL REFERENCES prestamo(id) ON DELETE CASCADE,
  metodo_de_pago TEXT NOT NULL,
  monto_total NUMERIC(12, 2) NOT NULL CHECK (monto_total > 0),
  monto_capital NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (monto_capital >= 0),
  monto_interes NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (monto_interes >= 0),
  fecha DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Cronograma de Pagos
CREATE TABLE IF NOT EXISTS cronograma_pagos (
  id SERIAL PRIMARY KEY,
  id_prestamo INT NOT NULL REFERENCES prestamo(id) ON DELETE CASCADE,
  id_pago INT REFERENCES pago(id) ON DELETE SET NULL,
  numero_cuota INT NOT NULL CHECK (numero_cuota > 0),
  fecha_limite DATE NOT NULL,
  saldo_capital_inicial NUMERIC(12, 2) NOT NULL CHECK (saldo_capital_inicial >= 0),
  pago_capital NUMERIC(12, 2) NOT NULL CHECK (pago_capital >= 0),
  pago_interes NUMERIC(12, 2) NOT NULL CHECK (pago_interes >= 0),
  monto_cuota NUMERIC(12, 2) NOT NULL CHECK (monto_cuota >= 0),
  saldo_capital_final NUMERIC(12, 2) NOT NULL CHECK (saldo_capital_final >= 0),
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'pagado', 'atrasado', 'abonado', 'cancelado')),
  UNIQUE (id_prestamo, numero_cuota)
);

-- 11. Pagos a Beneficiarios (Liquidaciones 1-a-1 a Inversionistas e Intermediarios)
-- Cada fila representa una obligación/liquidación individual (pendiente, pagada, reinvertida o mixta).
CREATE TABLE IF NOT EXISTS pago_beneficiario (
  id SERIAL PRIMARY KEY,
  id_prestamo INT NOT NULL REFERENCES prestamo(id) ON DELETE CASCADE,
  id_pago INT REFERENCES pago(id) ON DELETE CASCADE,
  tipo_beneficiario TEXT NOT NULL CHECK (tipo_beneficiario IN ('inversionista', 'intermediario')),
  id_inversionista INT REFERENCES inversionista(id),
  id_intermediario INT REFERENCES intermediario(id),
  monto_capital NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (monto_capital >= 0),
  monto_ganancia NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (monto_ganancia >= 0),
  monto_total NUMERIC(12, 2) NOT NULL CHECK (monto_total > 0),
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (
    estado IN ('pendiente', 'pagado', 'reinvirtio', 'mixto', 'cancelado')
  ),
  destino_capital TEXT CHECK (destino_capital IN ('pagado', 'saldo', 'no_aplica')),
  destino_ganancia TEXT CHECK (destino_ganancia IN ('pagado', 'saldo', 'no_aplica')),
  metodo_de_pago TEXT NOT NULL DEFAULT '',
  fecha_pago DATE,
  referencia TEXT NOT NULL DEFAULT '',
  notas TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (monto_total = monto_capital + monto_ganancia),
  CHECK (
    (tipo_beneficiario = 'inversionista' AND id_inversionista IS NOT NULL AND id_intermediario IS NULL)
    OR
    (tipo_beneficiario = 'intermediario' AND id_intermediario IS NOT NULL AND id_inversionista IS NULL)
  ),
  CHECK (
    tipo_beneficiario <> 'intermediario'
    OR (monto_capital = 0 AND estado IN ('pendiente', 'pagado', 'cancelado'))
  ),
  CHECK (
    estado IN ('pendiente', 'cancelado')
    OR fecha_pago IS NOT NULL
  )
);

-- 12. Movimientos de Capital del Inversionista (Libro mayor de depósitos, inversiones, retornos y retiros)
CREATE TABLE IF NOT EXISTS movimiento_inversionista (
  id SERIAL PRIMARY KEY,
  id_inversionista INT NOT NULL REFERENCES inversionista(id),
  id_prestamo INT REFERENCES prestamo(id) ON DELETE SET NULL,
  id_pago INT REFERENCES pago(id) ON DELETE SET NULL,
  id_pago_beneficiario INT REFERENCES pago_beneficiario(id) ON DELETE SET NULL,
  tipo TEXT NOT NULL CHECK (
    tipo IN (
      'deposito',
      'retiro',
      'inversion_prestamo',
      'retorno_capital',
      'reinversion_ganancia',
      'ajuste'
    )
  ),
  monto NUMERIC(12, 2) NOT NULL CHECK (
    (tipo = 'ajuste' AND monto <> 0)
    OR (tipo <> 'ajuste' AND monto > 0)
  ),
  metodo_de_pago TEXT NOT NULL DEFAULT '',
  referencia TEXT NOT NULL DEFAULT '',
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  notas TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Bitácora de Actividad Administrativa (Audit Log)
-- Registro inmutable de acciones realizadas por los administradores.
CREATE TABLE IF NOT EXISTS audit_log (
  id SERIAL PRIMARY KEY,
  id_usuario INT REFERENCES usuario(id) ON DELETE SET NULL,
  usuario_nombre TEXT NOT NULL,
  usuario_email TEXT NOT NULL,
  accion TEXT NOT NULL,
  entidad TEXT NOT NULL,
  entidad_id INT,
  descripcion TEXT NOT NULL,
  detalles JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- Indexes on Foreign Keys & Frequent Query Columns
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_prestamo_id_cliente ON prestamo(id_cliente);
CREATE INDEX IF NOT EXISTS idx_prestamo_id_tipo_prestamo ON prestamo(id_tipo_prestamo);
CREATE INDEX IF NOT EXISTS idx_prestamo_id_intermediario ON prestamo(id_intermediario);
CREATE INDEX IF NOT EXISTS idx_prestamo_id_aval ON prestamo(id_aval);
CREATE INDEX IF NOT EXISTS idx_prestamo_inv_id_inversionista ON prestamo_inversionista(id_inversionista);
CREATE INDEX IF NOT EXISTS idx_pago_id_prestamo ON pago(id_prestamo);
CREATE INDEX IF NOT EXISTS idx_pago_fecha ON pago(fecha DESC);
CREATE INDEX IF NOT EXISTS idx_cronograma_id_prestamo ON cronograma_pagos(id_prestamo);
CREATE INDEX IF NOT EXISTS idx_cronograma_id_pago ON cronograma_pagos(id_pago);
CREATE INDEX IF NOT EXISTS idx_pago_beneficiario_estado ON pago_beneficiario(estado);
CREATE INDEX IF NOT EXISTS idx_pago_beneficiario_id_inversionista ON pago_beneficiario(id_inversionista);
CREATE INDEX IF NOT EXISTS idx_pago_beneficiario_id_intermediario ON pago_beneficiario(id_intermediario);
CREATE INDEX IF NOT EXISTS idx_pago_beneficiario_id_prestamo ON pago_beneficiario(id_prestamo);
CREATE INDEX IF NOT EXISTS idx_pago_beneficiario_id_pago ON pago_beneficiario(id_pago);
CREATE INDEX IF NOT EXISTS idx_mov_inv_id_inversionista_fecha ON movimiento_inversionista(id_inversionista, fecha DESC);
CREATE INDEX IF NOT EXISTS idx_mov_inv_id_prestamo ON movimiento_inversionista(id_prestamo);
CREATE INDEX IF NOT EXISTS idx_mov_inv_id_pago_beneficiario ON movimiento_inversionista(id_pago_beneficiario);
CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_created_id ON audit_log(created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_id_usuario ON audit_log(id_usuario);
CREATE INDEX IF NOT EXISTS idx_audit_log_entidad ON audit_log(entidad);
CREATE INDEX IF NOT EXISTS idx_audit_log_accion ON audit_log(accion);

-- =============================================================================
-- Reporting View: Live Investor Capital & Payout Summary
-- =============================================================================
CREATE OR REPLACE VIEW v_resumen_inversionista AS
SELECT
  i.id,
  i.nombre_completo,
  i.email,
  i.fecha_registro,
  i.saldo AS saldo_disponible,
  COALESCE(inv_act.capital_invertido, 0.00)::NUMERIC(12, 2) AS capital_invertido,
  (i.saldo + COALESCE(inv_act.capital_invertido, 0.00))::NUMERIC(12, 2) AS balance_total,
  COALESCE(pb_agg.pendiente_por_liquidar, 0.00)::NUMERIC(12, 2) AS pendiente_por_liquidar,
  COALESCE(pb_agg.ganancias_pagadas, 0.00)::NUMERIC(12, 2) AS ganancias_pagadas,
  COALESCE(pb_agg.ganancias_reinvertidas, 0.00)::NUMERIC(12, 2) AS ganancias_reinvertidas,
  COALESCE(mov_agg.total_depositado, 0.00)::NUMERIC(12, 2) AS total_depositado,
  COALESCE(mov_agg.total_retirado, 0.00)::NUMERIC(12, 2) AS total_retirado,
  i.created_at,
  i.updated_at
FROM inversionista i
LEFT JOIN (
  SELECT
    id_inversionista,
    SUM(saldo_invertido) AS capital_invertido
  FROM prestamo_inversionista
  GROUP BY id_inversionista
) inv_act ON inv_act.id_inversionista = i.id
LEFT JOIN (
  SELECT
    id_inversionista,
    SUM(CASE WHEN estado = 'pendiente' THEN monto_total ELSE 0 END) AS pendiente_por_liquidar,
    SUM(CASE WHEN estado IN ('pagado', 'mixto') AND destino_ganancia = 'pagado' THEN monto_ganancia ELSE 0 END) AS ganancias_pagadas,
    SUM(CASE WHEN estado IN ('reinvirtio', 'mixto') AND destino_ganancia = 'saldo' THEN monto_ganancia ELSE 0 END) AS ganancias_reinvertidas
  FROM pago_beneficiario
  WHERE tipo_beneficiario = 'inversionista'
  GROUP BY id_inversionista
) pb_agg ON pb_agg.id_inversionista = i.id
LEFT JOIN (
  SELECT
    id_inversionista,
    SUM(CASE WHEN tipo = 'deposito' THEN monto ELSE 0 END) AS total_depositado,
    SUM(CASE WHEN tipo = 'retiro' THEN monto ELSE 0 END) AS total_retirado
  FROM movimiento_inversionista
  GROUP BY id_inversionista
) mov_agg ON mov_agg.id_inversionista = i.id;

-- =============================================================================
-- Essential Baseline Lookup Data
-- =============================================================================
INSERT INTO tipo_prestamo (nombre, descripcion)
VALUES
  ('Reditos', 'Préstamo con pagos periódicos de interés fijo sobre el saldo capital vigente.'),
  ('Financiamiento', 'Préstamo con cuotas fijas que amortizan capital e intereses en cada periodo.')
ON CONFLICT (nombre) DO NOTHING;
