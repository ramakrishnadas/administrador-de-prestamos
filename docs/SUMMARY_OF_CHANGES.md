# Resumen de Mejoras Recientes — Administrador de Préstamos


En las últimas semanas se realizó una renovación integral de la aplicación para hacerla más rápida, ordenada, segura y completa en el control diario de préstamos, capital de inversionistas, comisiones y administración del equipo. A continuación se resumen las mejoras principales:

---

## 1. Nueva Apariencia y Navegación Tipo Aplicación
- **Menú lateral moderno y plegable:** Se reemplazó la barra superior antigua por un menú lateral oscuro (que se puede contraer a una barra compacta de íconos cuando se necesite más espacio en pantalla), además de un menú adaptable para teléfonos y tabletas.
- **Ubicación clara y acceso rápido:** En la barra superior siempre se muestra en qué sección te encuentras y un botón directo **`+ Nuevo Préstamo`** disponible desde cualquier pantalla.
- **Tablas más cómodas y legibles:**
  - Todas las listas muestran ahora **10 registros por página** con texto más grande y claro, evitando tener que desplazarse largas distancias hacia abajo.
  - Se ajustaron los anchos de columna en **Préstamos** y **Clientes** para que todos los encabezados, montos, teléfonos y botones se vean completos sin recortes.
  - Todas las cantidades de dinero tienen ahora un formato uniforme en moneda (`$1,234.56`).
- **Diseño uniforme en toda la plataforma:** Se renovaron los formularios, ventanas emergentes, pantallas de detalle, el cronograma de pagos y la **Calculadora** para que toda la aplicación se sienta coherente y fácil de usar.

---

## 2. Control Completo del Capital de Inversionistas
Antes solo se veía un saldo general por inversionista. Ahora el sistema lleva un control exacto y automático de su dinero:
- **Desglose claro en todo momento:** En la lista y en el perfil de cada inversionista se muestran cuatro indicadores clave:
  - **Saldo Disponible:** Dinero libre listo para invertirse en nuevos préstamos o retirarse.
  - **Capital Invertido:** Dinero que sigue colocado en préstamos activos (baja automáticamente conforme los clientes abonan a capital).
  - **Balance Total:** Suma del saldo disponible más el capital invertido.
  - **Pendiente por Liquidar:** Dinero cobrado de pagos de clientes que está pendiente de entregarse o reinvertirse al inversionista.
- **Depósitos, retiros y ajustes:** Desde el perfil de cualquier inversionista se pueden registrar depósitos de nuevo capital, retiros o ajustes, manteniendo un historial completo en la tabla **Movimientos de Capital**.
- **Protección contra sobregiros:** Al asignar un inversionista a un nuevo préstamo, el sistema muestra su saldo disponible y no permite invertir una cantidad mayor a la que realmente tiene disponible.

---

## 3. Nueva Sección de Liquidaciones (Pagos a Inversionistas e Intermediarios)
Se incorporó el módulo **Liquidaciones** para llevar control uno a uno de cada pago que corresponde tanto a inversionistas como a intermediarios:
- **Generación automática al cobrar al cliente:** Cada vez que se registra un pago de un cliente, el sistema calcula automáticamente lo que le corresponde a cada inversionista (capital recuperado + ganancia) y la comisión del intermediario, dejándolos listos como **Pendientes**.
- **Opciones flexibles al liquidar inversionistas:**
  - **Pagar todo:** Entregar o transferir el 100% del monto al inversionista.
  - **Reinvertir todo:** Sumar el 100% directamente a su *Saldo Disponible* para futuros préstamos.
  - **Mixto:** Elegir por separado qué hacer con el capital y qué hacer con la ganancia (por ejemplo, devolver el capital a su *Saldo Disponible* y pagarle únicamente la ganancia por transferencia).
- **Comisiones flexibles para intermediarios:** Al crear un préstamo con intermediario, ahora se puede elegir cómo se calcula su comisión:
  - *Primera cuota de interés (100% de la cuota #1)* — se selecciona automáticamente en préstamos de tipo **Réditos**.
  - *Porcentaje de cada interés cobrado*.
  - *Porcentaje único sobre el monto del préstamo*.
  - *Monto fijo único*.
- **Reversión segura:** Si una liquidación se registró por error, se puede **Revertir** de vuelta a pendiente de manera controlada.

---

## 4. Fechas Fijas de Pago (Sin Desfase Mes con Mes)
Anteriormente, en préstamos quincenales las fechas se recorrían cada mes porque simplemente se sumaban 15 días exactos. Esto ya quedó corregido tanto al crear préstamos como en la **Calculadora**:
- **Quincenal:** Se pueden elegir días fijos del calendario como **Días 1 y 16**, **Días 5 y 20**, **Días 10 y 25**, **Día 15 y último día del mes** (ajustándose automáticamente a febrero y meses de 30 días), o definir dos días personalizados.
- **Semanal:** Se puede elegir el día exacto de la semana (por ejemplo, todos los viernes).
- **Mensual:** Toma automáticamente el día de la fecha de inicio del préstamo cada mes.
- **Opción "Saltar primera fecha de pago":** Si un préstamo inicia apenas unos días antes del siguiente día de pago, esta casilla permite recorrer la cuota #1 al siguiente periodo, mostrando en tiempo real cuál será exactamente la fecha del primer pago.

---

## 5. Gestión de Usuarios y Bitácora de Actividad
Para trabajar en equipo con mayor control y transparencia, se agregó el bloque **Administración** en el menú lateral:
- **Usuarios:** Permite ver quién tiene acceso al sistema, crear nuevos administradores, cambiar contraseñas o eliminar cuentas anteriores (con protección para no borrar por accidente tu propia cuenta ni al último administrador).
- **Actividad (Bitácora):** Un historial de solo lectura que registra automáticamente **quién hizo qué y cuándo** — préstamos creados o modificados, pagos registrados o eliminados, liquidaciones, depósitos/retiros y cambios en clientes o usuarios — con filtros por administrador, sección y tipo de acción.

---

## 6. Mayor Seguridad, Confiabilidad y Velocidad
- Todas las operaciones importantes (crear préstamos, registrar pagos, eliminar registros y procesar liquidaciones) se ejecutan de forma segura para evitar datos incompletos o duplicados.
- Se corrigieron errores de cálculo en plazos, tasas de interés en `0%`, edición de préstamos existentes y tiempos de carga en listados de pagos.
- El acceso a toda la información y acciones requiere iniciar sesión de forma segura.
