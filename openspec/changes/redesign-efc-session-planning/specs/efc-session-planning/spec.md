## Purpose

Define la programación visual, mantenimiento y ejecución de sesiones EFC dentro de un microciclo, conservando la jerarquía actual entre sesión, bloque, serie y ejercicio.

## ADDED Requirements

### Requirement: Representación semanal completa

El sistema SHALL mostrar los siete días pertenecientes al microciclo seleccionado y SHALL diferenciar días vacíos, días planificados, días parcialmente definidos y días cerrados.

#### Scenario: Semana sin sesiones

- **WHEN** el instructor abre un microciclo que no contiene sesiones
- **THEN** el sistema muestra los siete días del rango semanal con un estado vacío accionable en cada día válido
- **THEN** el sistema comunica cuántos días o sesiones todavía faltan según la configuración del macrociclo

#### Scenario: Semana con sesiones existentes

- **WHEN** el microciclo contiene sesiones en distintas fechas
- **THEN** el sistema ubica cada sesión en su día correspondiente sin ocultar los días restantes
- **THEN** el sistema permite seleccionar un día para consultar o editar sus sesiones

#### Scenario: Varias sesiones en un día

- **WHEN** una fecha contiene más de una sesión
- **THEN** el sistema muestra todas las sesiones de esa fecha en un orden estable
- **THEN** el sistema permite crear otra sesión hasta el límite operacional configurado en el macrociclo

### Requirement: CRUD completo de sesiones

El sistema SHALL permitir crear, consultar, actualizar y eliminar sesiones dentro del rango de fechas del microciclo.

#### Scenario: Creación de una sesión desde un día

- **WHEN** el instructor crea una sesión desde una fecha válida de la semana
- **THEN** el sistema deriva el día de la semana a partir de la fecha seleccionada
- **THEN** la sesión se incorpora al día correspondiente con su intensidad objetivo

#### Scenario: Edición de una sesión

- **WHEN** el instructor modifica fecha o intensidad de una sesión existente
- **THEN** el sistema valida que la nueva fecha permanezca dentro del microciclo
- **THEN** el cambio se refleja en la semana y en la persistencia

#### Scenario: Eliminación de una sesión

- **WHEN** el instructor solicita eliminar una sesión
- **THEN** el sistema solicita confirmación e informa el impacto sobre bloques, series y ejercicios dependientes
- **THEN** una eliminación confirmada retira toda la jerarquía y actualiza los indicadores de la semana

### Requirement: CRUD completo de bloques

El sistema SHALL permitir crear, consultar, actualizar, ordenar y eliminar bloques de una sesión, manteniendo su duración como un valor derivado de las series.

#### Scenario: Actualización de bloque

- **WHEN** el instructor modifica la categoría o el orden de un bloque
- **THEN** el sistema persiste el cambio y actualiza el resumen de la sesión
- **THEN** el sistema conserva el foco EFC heredado del mesociclo

#### Scenario: Duración derivada del bloque

- **WHEN** el instructor consulta o modifica las series de un bloque
- **THEN** el sistema muestra la duración del bloque derivada de los tiempos de trabajo
- **THEN** el sistema SHALL NOT permitir que la duración del bloque sea una fuente independiente de los tiempos de las series

#### Scenario: Eliminación de bloque

- **WHEN** el instructor confirma la eliminación de un bloque
- **THEN** el sistema elimina sus series y ejercicios asociados mediante la relación existente
- **THEN** el volumen planificado de la sesión se recalcula

### Requirement: CRUD completo de series

El sistema SHALL permitir crear, consultar, actualizar, ordenar y eliminar series dentro de un bloque.

#### Scenario: Prescripción de serie

- **WHEN** el instructor edita una serie
- **THEN** el sistema permite definir trabajo, descanso, RIR objetivo, RPE real cuando corresponda y orden de la serie
- **THEN** el sistema valida los rangos permitidos antes de persistir

#### Scenario: Eliminación de serie

- **WHEN** el instructor confirma la eliminación de una serie
- **THEN** el sistema elimina sus ejercicios asociados
- **THEN** el sistema recalcula duración y cobertura del bloque

### Requirement: CRUD completo de ejercicios

El sistema SHALL permitir crear, consultar, actualizar y eliminar ejercicios mediante la biblioteca o mediante nombre libre.

#### Scenario: Selección desde biblioteca

- **WHEN** el instructor selecciona un ejercicio de la biblioteca
- **THEN** la serie incorpora nombre, subtipo y referencia de biblioteca sin crear una copia independiente en el catálogo

#### Scenario: Edición de ejercicio

- **WHEN** el instructor edita un ejercicio existente
- **THEN** el sistema permite actualizar nombre, subtipo, referencia de biblioteca cuando corresponda, repeticiones, carga, porcentaje de 1RM, complejidad cognitiva y presencia de oponente

#### Scenario: Ejecución de ejercicio

- **WHEN** el instructor o deportista autorizado registra el ejercicio como completado
- **THEN** el sistema refleja el estado y lo conserva sin alterar la prescripción restante

### Requirement: Consistencia del volumen planificado

El sistema SHALL mantener una única cadena derivada de duración entre trabajo de series, minutos de bloque y minutos planificados de sesión.

#### Scenario: Cambio de tiempo de una serie

- **WHEN** cambia el tiempo de trabajo de una serie
- **THEN** el sistema actualiza la duración del bloque y la duración planificada de la sesión
- **THEN** las consultas posteriores y las vistas de carga reciben los mismos valores que la interfaz

#### Scenario: Eliminación de contenido planificado

- **WHEN** se elimina una serie o un bloque que contribuía volumen
- **THEN** el sistema persiste los agregados recalculados en la sesión afectada
- **THEN** la interfaz no depende de recalcular únicamente en memoria

#### Scenario: Tiempos de descanso

- **WHEN** una serie contiene tiempo de descanso
- **THEN** el sistema lo muestra como información de estructura y densidad
- **THEN** SHALL NOT duplicar descanso dentro del volumen planificado definido por tiempos de trabajo

### Requirement: Separación entre planificación y ejecución

El sistema SHALL presentar estados y acciones diferentes para una sesión planificada y una sesión cerrada.

#### Scenario: Sesión planificada

- **WHEN** una sesión todavía no registra duración real
- **THEN** el sistema prioriza fecha, intensidad, bloques, series y ejercicios prescritos
- **THEN** ofrece acciones para editar la prescripción

#### Scenario: Cierre de sesión

- **WHEN** el instructor cierra una sesión con duración real y RPE global válidos
- **THEN** el sistema calcula sRPE, cumplimiento y diferencia frente al plan
- **THEN** la sesión se identifica visualmente como cerrada

#### Scenario: Revisión posterior

- **WHEN** el instructor consulta una sesión cerrada
- **THEN** el sistema muestra planificado, real, RPE, sRPE, cumplimiento y estado de ejercicios sin confundirlos con valores editables de planificación

### Requirement: Experiencia responsive de programación

El sistema SHALL proporcionar una experiencia mobile-first de una sola tarea a la vez y SHALL aprovechar regiones simultáneas en viewport desktop cuando permitan comparar semana y detalle.

#### Scenario: Operación móvil

- **WHEN** el instructor programa desde un viewport móvil
- **THEN** puede recorrer los siete días, seleccionar uno y editar su contenido sin navegar por una jerarquía de acordeones simultáneos
- **THEN** las acciones primarias y controles críticos conservan áreas táctiles y foco visible

#### Scenario: Operación desktop

- **WHEN** el viewport dispone de espacio desktop
- **THEN** la semana permanece visible mientras el instructor consulta o edita el detalle seleccionado
- **THEN** las métricas semanales no desplazan el contenido principal operativo

### Requirement: Estados operativos explícitos

El sistema SHALL presentar estados inequívocos para carga, guardado, validación, éxito, error, vacío, deshabilitado y confirmación destructiva.

#### Scenario: Error al guardar

- **WHEN** una operación de creación, edición o eliminación falla
- **THEN** el sistema conserva los datos válidos del formulario y muestra el motivo accionable
- **THEN** el sistema SHALL NOT mostrar un éxito local que contradiga la persistencia

#### Scenario: Operación en curso

- **WHEN** una mutación está pendiente
- **THEN** la acción correspondiente refleja carga y evita envíos duplicados sin bloquear otras áreas independientes

#### Scenario: Resultado vacío

- **WHEN** no existen sesiones, bloques, series o ejercicios en el nivel seleccionado
- **THEN** el sistema explica específicamente qué falta y ofrece la acción pertinente de creación
