## 1. Fundamentos de dominio y persistencia

- [ ] 1.1 Definir agregados de volumen a partir de tiempos de trabajo de series y verificar con pruebas unitarias que descanso no incrementa `minutesBlock` ni `plannedMinutes`
- [ ] 1.2 Añadir cálculos puros para rango semanal, agrupación por fecha, sesión múltiple por día y métricas de objetivo, y verificar fechas límite y semanas parciales
- [ ] 1.3 Completar contratos de actualización y lectura puntual necesarios para sesiones, bloques, series y ejercicios, verificando que TypeScript compile sin casts nuevos
- [ ] 1.4 Cambiar el orden de consultas de sesiones a fecha estable y verificar mediante prueba de repositorio que sesiones de un mismo día conservan orden determinista

## 2. Casos de uso y server actions CRUD

- [ ] 2.1 Añadir actualización completa de sesión con derivación servidor-lado de `dayOfWeek` y validación del rango del microciclo, y verificar creación, edición dentro/fuera de rango y cambio de fecha
- [ ] 2.2 Añadir actualización completa de bloque con categoría y orden, conservando el foco del mesociclo, y verificar ordenamiento y rechazo de valores inválidos
- [ ] 2.3 Añadir actualización completa de serie, incluido orden, y verificar rangos de tiempos, RIR y RPE real
- [ ] 2.4 Añadir actualización completa de ejercicio y verificar edición de nombre, subtipo, referencia de biblioteca, prescripción, complejidad y oponente
- [ ] 2.5 Exponer server actions tipadas para cada actualización y asegurar que devuelvan datos autoritativos, error accionable o confirmación de éxito mediante pruebas de acciones
- [ ] 2.6 Incorporar confirmación y feedback consistente para eliminaciones de sesión, bloque, serie y ejercicio, verificando que ninguna respuesta local represente éxito después de un fallo persistente

## 3. Consistencia de volumen

- [ ] 3.1 Orquestar recálculo persistido de bloque y sesión después de crear o editar una serie, y verificar que una recarga devuelve los mismos agregados
- [ ] 3.2 Orquestar recálculo después de eliminar una serie o bloque, verificando cascada y eliminación completa de su aporte al volumen
- [ ] 3.3 Recalcular los valores de sesión después de crear o eliminar bloques, verificando que `plannedMinutes` nunca se mantiene solo en estado cliente
- [ ] 3.4 Añadir pruebas de aplicación para mutaciones encadenadas y fallos explícitos, incluyendo reintento sin duplicar la entidad
- [ ] 3.5 Verificar que ondulación de carga y demás consumidores leen el volumen persistido actualizado con una prueba de integración focalizada

## 4. Estado cliente y componentes semanales

- [ ] 4.1 Crear un estado normalizado para sesiones, bloques, series y ejercicios con selección independiente por día, sesión, bloque y serie, y verificar reemplazo por respuesta servidor sin duplicados
- [ ] 4.2 Crear el resumen de semana con días objetivo, sesiones creadas, minutos planificados, intensidad y sesiones incompletas, verificando sus estados vacío, parcial y completo
- [ ] 4.3 Crear la grilla de siete días con celdas para días vacíos, planificados y cerrados, y verificar agrupación de sesiones múltiples por fecha
- [ ] 4.4 Crear el flujo de selección diaria con bottom sheet o composición equivalente en móvil y panel lateral en desktop, verificando ambos breakpoints
- [ ] 4.5 Calcular las fechas del microciclo desde el inicio del macrociclo y `weekNumber`, verificando límites exactos y consistencia con navegación semanal

## 5. Edición progresiva y CRUD visual

- [ ] 5.1 Reemplazar la lista principal de sesiones por el editor semanal y verificar creación de sesión desde una celda vacía sin abandonar la semana
- [ ] 5.2 Implementar edición y eliminación de sesión en el panel seleccionado, verificando cambio de fecha, intensidad, reubicación visual y confirmación destructiva
- [ ] 5.3 Implementar lista y editor de bloques con categoría y orden, duración derivada, y verificación de agregar, reordenar y eliminar
- [ ] 5.4 Implementar editor de series con tiempo de trabajo, descanso, RIR, RPE, orden y resumen de densidad, verificando agregar, editar y eliminar
- [ ] 5.5 Implementar búsqueda de biblioteca, creación libre, edición completa y eliminación de ejercicios, verificando selección, guardado fallido y recuperación del formulario
- [ ] 5.6 Implementar estados de vacío accionables en sesión, bloque, serie y ejercicio, verificando que cada nivel ofrece la acción correspondiente
- [ ] 5.7 Añadir pendientes por entidad y prevención de envíos duplicados, verificando dimensiones estables y persistencia de datos tras errores

## 6. Planificación, ejecución y accesibilidad

- [ ] 6.1 Separar controles de prescripción de sesión abierta del resumen de sesión cerrada, verificando que una vista cerrada muestre valores reales sin parecer editable
- [ ] 6.2 Integrar cierre de sesión, cálculo de sRPE, cumplimiento y delta en el nuevo panel, verificando entradas inválidas y resultado persistido
- [ ] 6.3 Añadir confirmaciones para eliminaciones en cascada con mensaje de impacto, y verificar control de foco, teclado y cancelación
- [ ] 6.4 Asegurar áreas táctiles, nombres accesibles, foco visible y navegación por teclado en semana, selectores, formularios y hojas móviles mediante pruebas de componentes y revisión responsive
- [ ] 6.5 Aplicar estados de carga, guardado, error, vacío, deshabilitado y éxito con texto e iconografía semántica, y verificar que no dependan solo del color

## 7. Validación y retiro del builder anterior

- [ ] 7.1 Añadir pruebas del calendario para semanas vacías, sesión única, múltiples sesiones diarias, días cerrados y límites de `trainingDaysPerWeek`/`sessionsPerDay`
- [ ] 7.2 Añadir pruebas de regresión del flujo completo sesión → bloque → serie → ejercicio con CRUD y recarga, verificando paridad entre interfaz y repositorio
- [ ] 7.3 Ejecutar pruebas focalizadas de dominio, repositorio, server actions y componentes afectados, y verificar que todas pasen
- [ ] 7.4 Ejecutar type-check y lint/build según la configuración del repositorio, verificando que no haya errores introducidos por el cambio
- [ ] 7.5 Retirar estado y componentes obsoletos del builder monolítico solo después de verificar cobertura funcional equivalente en móvil y desktop
