## Why

La programación EFC actual expone sesiones, bloques, series y ejercicios como una lista de acordeones profundos, lo que dificulta entender la semana, completar el CRUD y operar desde móvil. Además, el volumen planificado se recalcula visualmente pero no se mantiene de forma consistente con la persistencia, por lo que la información puede divergir de las vistas de carga.

## What Changes

- Replantear la programación de sesiones alrededor de una vista semanal con los siete días del microciclo, incluyendo días vacíos y múltiples sesiones por día.
- Habilitar la creación, lectura, actualización y eliminación completa de sesiones, bloques, series y ejercicios desde la experiencia del instructor.
- Separar la planificación del registro de ejecución: prescripción, minutos reales, RPE, cierre y comprobación de ejercicios.
- Diseñar una experiencia mobile-first con selección diaria, edición progresiva y acciones primarias alcanzables; desktop aprovechará un panel de detalle simultáneo.
- Incorporar indicadores compactos de días, sesiones, minutos, intensidad, bloques incompletos y cumplimiento.
- Sincronizar volumen derivado entre series, bloques y sesiones usando una única fuente de verdad persistida.
- Mejorar estados de carga, vacío, error, guardado, validación, eliminación confirmada y recuperabilidad ante operaciones fallidas.
- Mantener la jerarquía, tablas, relaciones y reglas RLS existentes del modelo EFC; no se agregarán migraciones de esquema como parte de esta capacidad.

## Capabilities

### New Capabilities

- `efc-session-planning`: planificación semanal visual, CRUD operativo completo y ejecución consistente de sesiones EFC sin modificar su modelo de datos.

### Modified Capabilities

- Ninguna.

## Impact

- Afecta la ruta `src/app/dashboard/trainings/efc/session`, sus server actions, estado cliente y componentes de presentación.
- Afecta los casos de uso y puertos del dominio EFC cuando sea necesario exponer actualizaciones completas o recalcular volumen de forma transaccional.
- Usa las entidades existentes `EfcSession`, `EfcBlock`, `EfcSet` y `EfcExercise` sin cambios de esquema.
- Puede requerir ajustar consultas de ordenamiento y carga agregada, además de pruebas de dominio, acciones, repositorio y componentes.
- Extiende los patrones visuales existentes sin agregar una dependencia nueva de componentes o visualización.
