## Resolución de Ambigüedades Restantes 

### 1. Corrección sobre Servidores de Suplencia

**Tu aclaración:** La afirmación de la regla §4 era incorrecta. Un servidor de suplencia no necesita ser 100% compatible con las colas/solicitudes del afectado. Si lo fuera, ya estaría atendiendo esas colas de forma normal y no necesitaría ser definido como suplencia. La suplencia es un mecanismo de **emergencia** que permite a un servidor **ajeno** a las colas del afectado **tomar clientes temporalmente** durante la interrupción.

**Lógica corregida para la UI y el Motor:**

- **Selección en la UI:** En el selector de **Servidores de Suplencia**, se deben listar **todos los servidores del sistema** (del mismo servicio, de otros servicios, y polivalentes), independientemente de si son compatibles o no con las colas/solicitudes del afectado.
- **Alerta de compatibilidad:** Si el usuario selecciona un servidor que no atiende habitualmente las colas/solicitudes del afectado, la UI debe mostrar una **advertencia no bloqueante** (ej. *"Este servidor no atiende habitualmente este servicio. ¿Deseas usarlo como suplencia de todos modos?"*).
- **Tiempo de atención del suplente :** Cuando un servidor de suplencia atiende a un cliente de una cola que no es la suya, se debe determinar el tiempo de atención de la siguiente manera:
    1.  **Si el suplente tiene una distribución configurada para ese tipo de solicitud** (porque ese tipo de solicitud está en su lista de solicitudes habilitadas), **usa su propia distribución**.
    2.  **Si el suplente NO tiene una distribución configurada para ese tipo de solicitud** (porque no estaba en su lista), **usa la distribución del servidor afectado** (el servidor que está siendo suplantado). Es decir, el suplente hereda el tiempo de atención del servidor que está cubriendo.
- **Prioridad en la determinación del tiempo:** Primero se busca la configuración del suplente para esa solicitud. Si no existe, se usa la del afectado.

---

### 2. Semántica de Ejecución de Escenarios `What-If`

**Resolución:**
- **Simulación separada.** El motor debe ejecutar **dos corridas independientes** (o una tras otra) para cada par de servicios (Base vs. What-If). No se corren en paralelo dentro del mismo vector de estado.
- **Procedimiento:**
    1. El motor toma todos los servicios **Estándar** y corre la simulación completa (Baseline).
    2. Luego, para cada servicio **What-If**, toma el grafo original, **reemplaza** el servicio Base por el What-If (heredando todas las referencias de servicios subsiguientes, polivalentes e interrupciones globales que apuntaban al Base) y corre la simulación de nuevo.
    3. Los resultados de ambas corridas se comparan en la vista de Resultados.
- **Múltiples What-If:** Si hay más de un What-If sobre el mismo Base o sobre bases distintos, se corre una simulación por cada What-If. El usuario podrá ver los resultados comparativos de cada uno contra su Base.

---

### 3. Métrica de `Disconformidad` (Encuestas Negativas)

**Resolución:**
- **En la vista de Resultados:** Se debe agregar una nueva tarjeta o un indicador dentro de la tarjeta de cada servicio (junto a "Abandonos" y "Rechazados"). Ejemplo: *"Clientes disconformes: 12 (4.2%)"*.
- **En el Vector de Estado:** Se agrega una columna opcional por servicio: `clientes_disconformes`. No es necesario mostrarla en todas las filas, pero sí debe estar disponible si el usuario la activa en la configuración de columnas del vector.

---

### 4. Compatibilidad de Colas vs. Tipos de Solicitudes y Bloqueo *Head-of-Line*

**Resolución:**
- **Sorteo independiente:** Al llegar un cliente, primero se sortea la cola (según `% de clientes`) y luego se sortea el tipo de solicitud (según `%` de tipos de solicitud). Son independientes.
- **Bloqueo Head-of-Line:** Si un servidor (heterogéneo o polivalente) está asignado a una cola `C` pero **no** atiende el tipo de solicitud `S2` del primer cliente de `C`, el servidor **salta a ese cliente** y busca el siguiente cliente en la cola que sí sea compatible con sus solicitudes habilitadas. Esto rompe el FIFO estricto, pero es necesario para evitar deadlocks.
- **Regla de negocio:** Un servidor solo puede atender a un cliente si **su tipo de solicitud está en la lista de solicitudes habilitadas** para ese servidor. Si no, el cliente sigue esperando en la cola (o es atendido por otro servidor compatible).

---

### 5. Reglas del Estado `en_transito` en Servidores Polivalentes

**Resolución:**
- **¿Cuándo aplica el traslado?** Aplica **solo cuando el servidor cambia de un servicio A a un servicio B distinto**. No aplica al inicio de la simulación (el servidor comienza "en el servicio A" sin traslado inicial) ni al atender clientes del mismo servicio.
- **¿Qué pasa si hay prioridad mientras está `en_transito`?** Si el polivalente está en tránsito hacia un servicio de prioridad 2 y llega un cliente a un servicio de prioridad 1, el polivalente **no cambia de destino**; termina su tránsito actual, atiende lo que estaba planificado, y en la próxima iteración evaluará si va al servicio de prioridad 1.
- **¿Cómo se reporta el tiempo `en_transito` en métricas?** Se reporta como una categoría propia en la barra apilada del polivalente: `Ocioso`, `Ocupado`, `En tránsito`, `Interrumpido`.
- **¿Quién atiende primero si hay un dedicado y un polivalente libres?** **Primero el servidor dedicado del servicio.** El polivalente es un recurso de refuerzo; solo se activa si los dedicados están ocupados o no existen.
- **Interrupciones parciales:** Si un polivalente tiene una interrupción que afecta solo al servicio A (no al B), **puede seguir atendiendo el servicio B durante esa interrupción**. La interrupción lo saca de A, pero no de B. El estado del polivalente es `ausente` solo para los servicios afectados.

---

### 6. Truncado de Colas en Tarjeta de Resumen y Scroll de Heterogéneos

**Resolución:**
- **No truncar las colas.** Al igual que con los servidores heterogéneos, la tarjeta de resumen debe mostrar **todas las colas configuradas**. Si son muchas, se usa un contenedor con `max-height` y `overflow-y-auto` para mantener el layout sin romper la grilla.

---

### 7. Distribución `Poisson` en Tiempos y Cambio de Unidad

**Resolución:**
- **`Poisson` en tiempos:** Se **retira** de las opciones de tiempo (tanto en llegadas como en atenciones, traslados e interrupciones). `Poisson` solo se utiliza para conteo de eventos. El usuario debe usar `Exponencial`, `Uniforme`, `Normal` o `Constante`.
- **`Normal ≤ 0`:** Se **trunca** a un valor mínimo positivo (ej. `0.001`). Si el generador produce un valor negativo, se descarta y se vuelve a generar (o se trunca al valor mínimo).
- **Cambio de unidad (`Horas` → `Minutos`):** Se deben **convertir automáticamente todos los valores numéricos existentes** en el estado global (multiplicar por 60 al pasar a minutos, dividir por 60 al volver a horas). Las etiquetas visuales (`h` / `min`) también cambian.

---

### 8. Campos y Casos Borde del Modal

**Resolución:**
- **Auto-derivación:** **Se permite.** Un servicio puede derivar clientes a sí mismo (ej. un cliente que vuelve a la misma cola para otro trámite). El selector de servicios subsiguientes **debe incluir al propio servicio** como opción.
- **Confirmación al cambiar a `Sin llegadas`:** La confirmación debe ser **al guardar el modal**, no al instante de cambiar el selector. El usuario puede cambiar de `Con llegadas` a `Sin llegadas` y luego arrepentirse; solo cuando presione "Guardar" se le preguntará si desea borrar los porcentajes de cola previamente configurados. Esto evita pérdida accidental de datos en el borrador.