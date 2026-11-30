## Context

La implementación actual ya persiste la jerarquía `Microcycle → Session → Block → Set → Exercise`, con acceso por tenant y cascada para los dependientes. La ruta de sesiones concentra lectura, mutaciones, estado y presentación en un cliente grande; `plannedMinutes` y `minutesBlock` son valores denormalizados, pero hoy pueden quedarse distintos de los tiempos almacenados en las series.

Esta capacidad mantiene esas tablas y contratos públicos. El despliegue debe ser de presentación y aplicación; véase `proposal.md` para la motivación y `specs/efc-session-planning/spec.md` para el comportamiento observable.

## Goals / Non-Goals

**Goals:**

- Presentar la semana como unidad principal de planificación sin perder la jerarquía existente.
- Reutilizar las entidades EFC y mantener compatibilidad con las consultas actuales.
- Completar el CRUD visible y consistente para sesiones, bloques, series y ejercicios.
- Separar edición de prescripción de registro de ejecución.
- Mantener los agregados de volumen persistidos coherentes con la jerarquía.
- Diseñar un flujo móvil progresivo y una composición desktop con semana y detalle simultáneos.

**Non-Goals:**

- Cambiar tablas, restricciones, RLS o relaciones del esquema EFC.
- Introducir una entidad persistente independiente para “día”.
- Rediseñar macrociclos, mesociclos o microciclos.
- Agregar una biblioteca de componentes, drag and drop o sincronización en tiempo real.
- Cambiar fórmulas metodológicas de EFC, sRPE, densidad o RIR.
- Añadir plantillas, duplicación masiva o planificación automática en esta fase.

## Decisions

### La sesión representa el día dentro del modelo

La celda de un día agrupará cero, una o varias sesiones de la misma fecha. `dayOfWeek` seguirá derivándose de `date` en el servidor y no se ofrecerá como una entrada independiente.

Esto conserva el soporte existente para varias sesiones por día mediante `sessionsPerDay`, evita una migración y elimina estados donde fecha y día almacenado se contradigan.

Alternativa descartada: agregar una tabla `efc_training_days`. Aportaría explícitamente calendario y orden, pero duplicaría fechas, requeriría migraciones y no resolvería el problema principal de interacción.

### La vista semanal es el nivel de navegación

La página calculará un rango de siete fechas a partir del `weekNumber` del microciclo y entregará al cliente todas las sesiones agrupadas por fecha. El calendario mostrará los días vacíos además de los planificados y un resumen estable de programación.

En móvil, seleccionar un día abre su detalle mediante una superficie progresiva, preferentemente el componente bottom sheet existente. En desktop, el calendario permanece visible junto a un panel de detalle; ambos comparten la selección.

Alternativa descartada: conservar la lista de sesiones como entrada principal. Es simple y reutiliza el cliente actual, pero no permite reconocer disponibilidad, déficit o distribución semanal sin leer cada elemento.

### El detalle reemplaza acordeones multinivel

La interfaz dividirá la jerarquía en componentes con responsabilidad limitada:

```text
SessionWeekView
  ├─ WeekSummary
  ├─ WeekDayGrid
  └─ SelectedDayPanel
       └─ SessionEditor
            └─ BlockList
                 └─ SetEditor
                      └─ ExerciseList
```

Cada nivel tendrá su propia presentación de lectura, edición, confirmación y estado de mutación. Los detalles avanzados se abren progresivamente; no se renderizan todos los formularios expandidos a la vez.

Alternativa descartada: extender los tres niveles actuales de acordeón. Mantendría el acoplamiento, elevaría el costo de estado local y seguiría siendo incómodo en pantallas estrechas.

### La duración tiene una fuente de verdad

Los tiempos `workSeconds` de las series son la fuente para `minutesBlock`. La suma de los bloques es la fuente para `plannedMinutes`. El descanso se usa para densidad y cobertura operativa, pero no incrementa volumen planificado.

Los campos existentes de bloque y sesión continúan almacenando agregados denormalizados para consultas y gráficos. Toda mutación de una serie recalculará y persistirá bloque y sesión antes de devolver un resultado autoritativo. Eliminar un bloque o serie seguirá la misma ruta de agregación.

Alternativa descartada: mantener `minutesBlock` editable independientemente. Permite una planificación rápida sin series, pero produce dos fuentes de verdad y hace imposible saber cuál valor representa la prescripción real.

### Las mutaciones de jerarquía se orquestan desde casos de uso

El cliente no calculará agregados persistentes como decisión final. Las server actions validarán autorización y delegarán en casos de uso que:

1. mutan el elemento solicitado;
2. recargan sus hermanos necesarios;
3. calculan los agregados;
4. persisten los valores denormalizados del padre;
5. devuelven las entidades actualizadas.

Las firmas del repositorio pueden ampliarse con operaciones de lectura puntual o actualización agregada que usen las tablas existentes. Los errores se propagan explícitamente para conservar formularios y permitir reintento.

Alternativa descartada: disparar múltiples eventos desde el cliente y esperar que el estado local coincida. La recarga y otras vistas podrían observar valores parciales o divergentes.

### Planificación y ejecución comparten datos, no formularios

Una sesión abierta utilizará controles de prescripción. Una sesión cerrada se verá prioritariamente como resumen de ejecución: minutos reales, RPE, sRPE, cumplimiento y ejercicios completados. El cierre tendrá su propia entrada para evitar mezclar datos planificados con observados.

La corrección futura de una sesión cerrada queda fuera de este cambio; no se inferirá una reapertura implícita desde el editor.

Alternativa descartada: un único editor permanente con todos los campos. Simplifica componentes inicialmente, pero aumenta errores al mezclar prescripción y resultado real.

### Los componentes visuales usan los tokens existentes

Semana, tarjetas, barras de progreso, badges y paneles usarán componentes y tokens ya presentes. Color e iconografía complementarán texto, no sustituirán estado. Los indicadores mostrarán al menos:

- sesiones realizadas frente al objetivo semanal;
- minutos planificados;
- distribución o pico de intensidad;
- sesiones incompletas;
- cumplimiento de sesiones cerradas.

No se introduce una dependencia gráfica: los agregados son suficientemente simples para barras, segmentos y badges con CSS.

Alternativa descartada: incorporar una librería de calendario o charts. Añadiría peso y personalización innecesarios para una semana de siete celdas.

### El estado del cliente es normalizado y por selección

El cliente mantendrá entidades indexadas por `id`, junto con relaciones por padre y una selección activa de fecha, sesión, bloque y serie. Las actualizaciones reemplazarán entidades por respuesta del servidor, en vez de reconstruir árboles completos.

La carga inicial seguirá entregando la jerarquía del microciclo seleccionado. Solo se hará carga diferida si una futura implementación identifica costo medible; precargar evita pantallas de “cero” y simplifica la vista semanal.

Alternativa descartada: un `useState` por acordeón y árbol anidado mutable. Es difícil de invalidar, duplica estados derivados y favorece inconsistencias.

## Risks / Trade-offs

- [Los agregados se actualizan en varias escrituras sin una transacción SQL nueva] → Mitigar calculando siempre desde datos recargados, propagando errores, devolviendo estado autoritativo y priorizando una prueba de reintento; evaluar un RPC solo si la implementación muestra fallos de consistencia reales.
- [Bloques existentes con duración manual pero sin series] → Mitigar mostrando esos bloques como incompletos durante la migración lógica y conservando su valor actual hasta que se edite una serie; no alterar datos históricos silenciosamente.
- [Varias sesiones del mismo día aumentan densidad móvil] → Mitigar mostrando conteo e intensidad resumidos en la celda y obligando a seleccionar sesión en el panel detallado.
- [La separación en componentes incrementa archivos y coordinación] → Mitigar extrayendo patrones después de definir los contratos de datos; evitar abstracciones genéricas prematuras.
- [Ediciones `onBlur` pueden perder feedback o enviar dos veces] → Mitigar usando guardado explícito para formularios complejos, pendientes por entidad y respuestas optimistas solo en controles reversibles como completar ejercicio.
- [El manejo completo de confirmaciones puede entorpecer el flujo] → Mitigar reservando confirmación modal para eliminaciones con dependientes y usando deshacer solo cuando exista una operación segura verificable.
- [La semana puede quedar angosta en desktop intermedio] → Mitigar mediante grilla de siete columnas solo cuando exista espacio suficiente y desplazamiento horizontal controlado o selector compacto en tablet.

## Migration Plan

1. Introducir funciones de cálculo y casos de uso que recalculen volumen sin modificar interfaz visible.
2. Exponer acciones de actualización completas y ordenar sesiones por fecha de forma estable.
3. Añadir pruebas de dominio, aplicación y repositorio para CRUD y agregados.
4. Construir componentes semanales en paralelo al builder existente, inicialmente detrás de una selección interna estable.
5. Migrar la ruta al nuevo estado normalizado y retirar el builder monolítico cuando la cobertura funcional equivalente esté verificada.
6. Validar móvil, desktop, teclado, estados de error y sesiones cerradas.
7. Desplegar sin migración de base de datos. Rollback: volver la ruta al componente anterior; los datos creados siguen siendo compatibles con el modelo previo.
