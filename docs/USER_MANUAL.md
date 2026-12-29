# Manual de Usuario — Administrador de Préstamos

Guía práctica y sencilla para el uso diario de la plataforma por parte de los administradores.

---

## 1. Inicio de Sesión y Navegación

1. Ingresa a la aplicación con tu **Correo electrónico** y **Contraseña**.
2. En el menú lateral izquierdo encontrarás todas las secciones organizadas en cuatro bloques:
   - **Operaciones:** `Inicio`, `Préstamos`, `Pagos`, `Liquidaciones`
   - **Gestión:** `Clientes`, `Inversionistas`, `Intermediarios`, `Avales`
   - **Utilidades:** `Calculadora`
   - **Administración:** `Usuarios`, `Actividad`
3. **Atajos útiles:**
   - Usa el botón junto a la ruta superior para **contraer o expandir** el menú lateral cuando necesites más ancho para ver tablas.
   - Usa el botón azul **`+ Nuevo Préstamo`** en la esquina superior derecha para registrar un préstamo desde cualquier pantalla.
   - Para cerrar sesión, haz clic en el ícono de salida en la parte inferior del menú lateral.

---

## 2. Registro y Consulta de Personas (Clientes, Avales, Intermediarios e Inversionistas)

Estas cuatro secciones funcionan de la misma forma:
1. Abre la sección correspondiente desde el menú lateral.
2. Usa el buscador en la parte superior derecha de la tabla para encontrar a alguien por nombre y navega con los botones de paginación en la parte inferior.
3. Haz clic en **`+ Registrar`** para dar de alta un nuevo registro, en **`Editar`** para actualizar sus datos, o haz clic directamente sobre una fila para abrir su ficha completa.
4. Para eliminar un registro, entra a su ficha y haz clic en **`Eliminar`** (el sistema protege automáticamente cualquier registro que ya esté ligado a préstamos o historial financiero).

> **Consejo:** Al llenar un préstamo nuevo, también puedes dar de alta un cliente, aval, intermediario o inversionista al instante usando el botón **`+`** que aparece junto a cada lista desplegable.

---

## 3. Control de Capital de Inversionistas (Depósitos y Retiros)

Entra a **Inversionistas** y haz clic sobre el nombre de un inversionista para ver su panel financiero.

### ¿Qué significa cada indicador?
- **Saldo Disponible:** Dinero libre que el inversionista tiene listo para invertir en nuevos préstamos o retirar.
- **Capital Invertido:** Dinero que actualmente está prestado y aún no ha sido devuelto por los clientes.
- **Balance Total:** Suma del saldo disponible más el capital invertido.
- **Pendiente por Liquidar:** Dinero de cuotas ya cobradas a clientes que aún falta pagarle al inversionista o sumarle a su saldo.

### Cómo registrar un depósito, retiro o ajuste
1. En la ficha del inversionista, haz clic en **`+ Depósito`** o **`− Retiro`**.
2. Selecciona el tipo de movimiento (**Depósito**, **Retiro** o **Ajuste**), escribe el **Monto**, elige la **Fecha**, **Método de Pago**, una **Referencia** (folio o comprobante) y **Notas** opcionales.
3. Revisa el recuadro de **Nuevo saldo proyectado** (no se permite retirar más del saldo disponible).
4. Haz clic en **`Guardar Movimiento`**. El saldo se actualiza al instante y el movimiento queda guardado en la tabla **Movimientos de Capital**.

---

## 4. Simular un Préstamo (Calculadora)

1. Abre **Calculadora** en el menú lateral.
2. Escribe el **Monto del préstamo**, la **Tasa de interés anual (%)**, la **Periodicidad** (*Semanal*, *Quincenal* o *Mensual*), el **Plazo** (número total de cuotas) y la **Fecha de inicio**.
3. Elige los **Días de Pago** (ver sección siguiente) y haz clic en **`Calcular`**.
4. Verás el resumen con el monto de cada cuota, el total a pagar, los intereses totales y la tabla completa fecha por fecha. Usa **`Limpiar`** para hacer otra simulación.

---

## 5. Crear y Editar un Préstamo

Haz clic en **`+ Nuevo Préstamo`** y completa las tres tarjetas de izquierda a derecha:

### 1) Participantes
1. Selecciona el **Cliente** *(obligatorio)*.
2. *(Opcional)* Selecciona un **Intermediario**. Al elegir uno, aparecerá el recuadro **Comisión de Intermediario** para indicar cómo se le pagará:
   - **Sin comisión automática:** No se genera comisión automática.
   - **Primera cuota de interés (100% cuota #1):** Ideal para *Réditos* (se selecciona en automático); entrega el 100% del interés de la primera cuota al intermediario.
   - **Porcentaje de cada interés (%):** Genera una comisión proporcional en cada pago de intereses del cliente.
   - **Porcentaje único del monto (%):** Genera una sola comisión pendiente al crearse el préstamo, calculada sobre el monto prestado.
   - **Monto fijo único ($):** Genera una sola comisión pendiente por una cantidad exacta al crearse el préstamo.
3. *(Opcional)* Selecciona un **Aval**.

### 2) Origen de Fondos
1. Haz clic en **`+ Agregar inversionista`**.
2. Elige un inversionista — en la lista verás cuánto **Saldo Disponible** tiene cada uno.
3. Escribe el **Monto Invertido** (el sistema no dejará exceder su saldo disponible) y define el porcentaje de ganancia para el **Inversionista** y el **Administrador** (deben sumar `100%`).
4. Haz clic en **`Guardar`**. Puedes agregar varios inversionistas en un mismo préstamo; el campo **Monto Total** sumará sus aportaciones automáticamente.

### 3) Condiciones de Préstamo
1. Elige el **Tipo de Préstamo**:
   - **Financiamiento:** Cuotas fijas que incluyen capital e intereses en cada pago.
   - **Réditos:** Pagos periódicos de interés sobre el capital vigente (el cliente puede abonar capital extra cuando lo desee).
2. Captura la **Tasa de Interés** (anual para *Financiamiento*, mensual para *Réditos*), la **Periodicidad**, el **Plazo** (número de cuotas) y la **Fecha de Inicio**.
3. Configura los **Días de Pago**:
   - **Quincenal:** Selecciona días fijos (por ejemplo, *Días 1 y 16*, *Días 5 y 20*, *Días 10 y 25*, *Día 15 y último día del mes*) o elige *Personalizado* para escoger tus propios días.
   - **Semanal:** Elige el día de la semana en que se realizarán los pagos (*Lunes* a *Domingo*).
   - **Mensual:** Se toma automáticamente el día de la *Fecha de Inicio* cada mes.
   - **Saltar primera fecha de pago** *(Quincenal y Semanal)*: Activa esta casilla si el préstamo inicia muy cerca del próximo día de pago y prefieres que la cuota #1 comience en la siguiente fecha. Revisa la etiqueta azul **`1ª cuota`** para confirmar la fecha exacta.

### Revisar y Guardar
1. Haz clic en **`Ver cronograma de pagos`** para comprobar todas las fechas y montos.
2. Haz clic en **`Confirmar`** dentro de la ventana del cronograma y después en **`Registrar`**.
3. Al guardar, el capital aportado se descuenta automáticamente del *Saldo Disponible* de cada inversionista y pasa a su *Capital Invertido*.

> **Nota sobre edición:** Si entras a **`Editar Préstamo`** en un préstamo que ya tiene pagos registrados por el cliente, no será posible modificar sus inversionistas a menos que primero se eliminen esos pagos.

---

## 6. Registrar y Eliminar Pagos de Clientes

1. Entra a **Préstamos** y haz clic sobre el préstamo deseado para ver su detalle y su **Cronograma de Pagos**.
2. En la cuota pendiente que el cliente está pagando, haz clic en **`Registrar Pago`**.
3. Revisa los montos:
   - En **Financiamiento**, el monto de la cuota, capital e intereses vienen ya calculados.
   - En **Réditos**, el pago mínimo es el interés del periodo. Si el cliente paga una cantidad mayor, la diferencia se aplica automáticamente a **Capital** y las cuotas futuras de interés se recalculan solas sobre el nuevo saldo.
4. Elige el **Método de Pago** y la **Fecha de Pago**, y haz clic en **`Registrar Pago`**.

### Colores de las cuotas pagadas
- **Verde:** Pagada a tiempo o por adelantado.
- **Amarillo:** Pagada con 1 a 5 días de retraso.
- **Rojo:** Pagada con más de 5 días de retraso.

### ¿Qué hace el sistema automáticamente al cobrar?
- Reduce el saldo pendiente del préstamo y el *Capital Invertido* de cada inversionista.
- Crea automáticamente los registros pendientes en **Liquidaciones** para cada inversionista (y para el intermediario, si aplica).

### Cómo eliminar un pago capturado por error
- Haz clic en **`Eliminar`** en la fila de la cuota pagada.
- Si ese pago ya fue liquidado a algún inversionista o intermediario en **Liquidaciones**, primero deberás **Revertir** esa liquidación; una vez pendiente, al eliminar el pago del cliente el saldo y el cronograma regresan exactamente a su estado anterior.

---

## 7. Liquidaciones (Pagar o Reinvertir a Inversionistas e Intermediarios)

Abre **Liquidaciones** en el menú lateral (también puedes liquidar directamente desde la ficha de cada inversionista o intermediario).

1. En la parte superior verás el resumen de cuánto falta por liquidar a **Inversionistas** y a **Intermediarios**.
2. Usa las pestañas **Pendientes**, **Liquidados** o **Todos**, el filtro por tipo de beneficiario y el buscador para encontrar rápidamente cualquier movimiento.
3. Haz clic en **`Liquidar`** en el registro que deseas procesar:
   - **Si es un Inversionista**, elige qué hacer con el monto:
     1. **Pagar todo:** Se le entrega o transfiere todo el dinero (capital + ganancia).
     2. **Reinvertir todo:** Todo el dinero se suma a su *Saldo Disponible* para usarlo en futuros préstamos.
     3. **Mixto** *(cuando incluye capital y ganancia)*: Eliges por separado el destino de cada parte (por ejemplo, devolver el **Capital** a su *Saldo Disponible* y pagarle únicamente la **Ganancia** por transferencia).
   - **Si es un Intermediario:** Confirma el pago de su comisión indicando el método de pago, la fecha y una referencia opcional.
4. Haz clic en **`Confirmar Liquidación`**. Todo monto destinado a saldo disponible se abona al instante al perfil del inversionista.

### ¿Cómo corregir una liquidación?
- Haz clic en **`Revertir`** sobre cualquier liquidación ya procesada para devolverla a **Pendiente**. Si el dinero se había sumado al saldo disponible del inversionista, el sistema lo descuenta automáticamente siempre que aún no haya sido usado en un nuevo préstamo.

---

## 8. Administración de Usuarios y Bitácora de Actividad

### Usuarios (`Administración → Usuarios`)
- **Crear administrador:** Haz clic en **`+ Registrar Usuario`**, captura su *Nombre Completo*, *Correo Electrónico* y *Contraseña* (mínimo 6 caracteres), y guarda.
- **Editar o cambiar contraseña:** Haz clic en **`Editar`** en cualquier usuario. Si solo cambias nombre o correo, deja el campo de contraseña vacío.
- **Eliminar usuario:** Haz clic en **`Eliminar`** y confirma. Por seguridad, no podrás eliminar tu propia cuenta activa ni al último administrador del sistema.

### Bitácora de Actividad (`Administración → Actividad`)
- Muestra en orden cronológico todas las acciones realizadas en el sistema (préstamos, pagos, liquidaciones, movimientos de capital, cambios en clientes/inversionistas/usuarios).
- Puedes filtrar por **Administrador**, **Módulo**, **Acción** o buscar por texto.
- Haz clic sobre la descripción para abrir directamente el préstamo o persona involucrada, o presiona **`Detalles`** para ver el desglose completo de esa operación. Este historial es de solo lectura para garantizar total transparencia.
