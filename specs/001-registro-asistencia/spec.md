# Feature Specification: Registro de asistencia de niños

**Feature Branch**: `001-registro-asistencia`

**Created**: 2026-12-31

**Status**: Draft

**Input**: User description: "Aplicación para registrar la asistencia de niños en un aula, con
inicio de sesión por token, en versión web y Android. Las pantallas y sus flujos se basan en el
proyecto de Google Stitch "Daycare Management Dashboard" (ID 10098344235735741160). Antes de
redactar, revisa sus pantallas e indica cuáles quedan dentro del alcance y cuáles faltan."

## Referencia visual y alcance

Fuente: proyecto de Stitch `10098344235735741160` (marca "Generación de Valientes"). Todos los
diseños son móviles.

### Pantallas dentro del alcance

| Pantalla en Stitch | Uso | Historia |
|--------------------|-----|----------|
| PLOGIN | Inicio de sesión | 1 |
| Control de Puerta | Lista del día, búsqueda, filtros, salida, menú y cerrar sesión | 1, 2, 4 |
| Registro de Asistencia, Paso 1 | Buscar infante | 2 |
| Registro de Asistencia, Paso 2 | Confirmar datos y quién entrega | 2 |
| Registro de Infante, Opción B | Alta de un niño y sus contactos | 3 |
| Detalle de Infante | Ficha, contactos, historial del día y salida | 4 |

### Pantallas y estados que faltan en Stitch

| Falta | Decisión para esta versión |
|-------|----------------------------|
| Estados vacíos, de carga, de error y sin conexión | Incluidos, sin diseño previo |
| Versión web en pantallas anchas | Incluida, adaptando los diseños móviles |
| Modal de salida con los contactos asociados al niño | Incluido; falta diseñarlo |
| Selección y administración de aulas | Fuera de alcance; hay una sola aula |
| Recuperación de contraseña | Fuera de alcance; la gestiona la administración |
| Administración de usuarios | Fuera de alcance |
| Editar la ficha de un niño y sus contactos | Fuera de alcance |
| Corregir o anular una asistencia | Fuera de alcance; lo hace un administrador fuera de la app |
| Reportes, historial por niño y exportación | Fuera de alcance |

## Clarifications

### Session 2026-12-31

- Q: ¿Cómo debe guardarse la persona que retira, si el servicio de salida no la admite? → A: se amplía el backend: la salida recibe el contacto que retira, comprueba que esté asociado al niño y lo guarda.
- Q: ¿Cómo funciona el código de asistencia del ingreso y la salida? → A: la app lo genera al
ingresar y lo muestra para entregarlo a la familia; al salir la educadora escribe el que
presentan.
- Q: ¿Qué pasa si la familia pierde u olvida el código? → A: un administrador lo consulta fuera
de la app, tras verificar a la persona, y la salida se registra normalmente.
- Q: ¿Cómo inician sesión las educadoras? → A: solo con correo y contraseña en esta versión.
- Q: ¿De dónde obtiene la app los parentescos? → A: de un servicio nuevo del backend que los
  liste.
- Q: ¿Se pueden corregir los nombres del niño al confirmar su ingreso? → A: No en esta versión;
  se muestran sin poder editarse.
- Q: ¿Qué se puede buscar en la lista del día? → A: Solo por nombre o apellido del niño.
- Q: ¿Desde qué pantallas se puede cerrar la sesión? → A: Solo desde Control de Puerta, con el
  botón de su encabezado.

- Q: ¿Quién puede retirar a un niño? → A: Solo un contacto ya asociado a él, elegido en un modal
  que muestra sus contactos.
- Q: ¿Qué pasa si quien viene a retirar no está entre los contactos? → A: El niño no se entrega.
  Se conversa con una persona autorizada y solo se registra la salida cuando llega un contacto
  asociado.
- Q: ¿Cómo se corrige un ingreso o una salida registrados por error? → A: Solo un administrador,
  fuera de la aplicación.
- Q: ¿Un niño retirado puede volver a ingresar el mismo día? → A: No; un ingreso y una salida por
  día.

### Session 2027-01-01

- Q: ¿Cómo se obtiene la persona que retiró al niño al consultar la ficha de detalle o el historial del día? → A: La consulta diaria incluye la persona que retiró al niño cuando existe salida registrada (o vacío mientras sigue en aula), y la ficha muestra ese contacto en el historial del día.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Iniciar sesión (Priority: P1)

Una educadora inicia sesión para acceder a la puerta, los retiros y la lista del día.

**Why this priority**: sin sesión no se puede acceder a ninguna información.

**Independent Test**: con una cuenta habilitada, entrar, ver la lista del día y cerrar sesión.

**Acceptance Scenarios**:

1. **Given** una cuenta habilitada, **When** ingresa con correo y contraseña, **Then** ve el
   Control de Puerta.
2. **Given** credenciales incorrectas o una cuenta no habilitada, **When** intenta ingresar,
   **Then** ve un mensaje de error y no accede.
3. **Given** que no hay sesión, **When** intenta abrir cualquier otra pantalla, **Then** se le
   envía al inicio de sesión.
4. **Given** una sesión abierta, **When** cierra sesión o la sesión vence, **Then** vuelve al
   inicio de sesión y ya no ve datos.

---

### User Story 2 - Registrar la llegada (Priority: P1)

En la puerta, la educadora busca al niño, confirma sus datos, indica quién lo entrega y registra
la asistencia.

**Why this priority**: es el propósito principal de la aplicación.

**Independent Test**: con niños ya cargados, registrar una llegada y comprobar que aparece
"En aula" en la lista del día con su hora de ingreso.

**Acceptance Scenarios**:

1. **Given** niños con nombres parecidos, **When** busca por nombre o apellido, **Then** ve cada
   coincidencia con nombre completo, edad, responsable, teléfono y estado.
2. **Given** un niño pendiente, **When** confirma sus datos, elige un contacto registrado y
   guarda, **Then** queda "En aula" con la hora y la persona que lo entregó, y la app muestra el
   código de asistencia del día para entregarlo a la familia.
3. **Given** que lo entrega alguien que no está en la lista, **When** completa los datos del
   nuevo contacto, **Then** la asistencia se guarda y el contacto queda asociado al niño.
4. **Given** un niño que ya tiene ingreso hoy, **When** aparece en la búsqueda, **Then** no se
   puede registrar un segundo ingreso.

---

### User Story 3 - Dar de alta a un niño (Priority: P2)

La educadora registra a un niño nuevo con su fecha de nacimiento, la persona que lo entrega y,
opcionalmente, un contacto adicional.

**Why this priority**: es necesario para recibir a niños que aún no están en el sistema.

**Independent Test**: dar de alta un niño y encontrarlo después en la búsqueda.

**Acceptance Scenarios**:

1. **Given** el menú abierto, **When** completa los campos obligatorios y guarda, **Then** el
   niño queda disponible para registrar su asistencia.
2. **Given** un campo obligatorio vacío o una fecha de nacimiento futura, **When** intenta
   guardar, **Then** se indica el campo y no se guarda.
3. **Given** el contacto adicional desactivado, **When** guarda, **Then** solo se crea el
   contacto principal.
4. **Given** datos escritos sin guardar, **When** intenta salir, **Then** se le pide
   confirmación.

---

### User Story 4 - Consultar el día y registrar la salida (Priority: P2)

La educadora ve quién está en el aula, consulta la ficha de un niño y registra su salida.

**Why this priority**: permite controlar quién sigue en el aula y cerrar la asistencia del día.

**Independent Test**: con un niño "En aula", abrir su ficha, registrar la salida y verificar el
cambio de estado y de los totales.

**Acceptance Scenarios**:

1. **Given** asistencias registradas, **When** abre el Control de Puerta, **Then** ve la lista de
   hoy y los totales de "Todos", "En aula" y "Retirados".
2. **Given** la lista, **When** filtra por estado o busca por nombre o apellido del niño,
   **Then** solo ve las coincidencias.
3. **Given** un niño "En aula", **When** pide su salida desde la lista o la ficha, **Then** se
   abre un modal con sus contactos asociados, mostrando nombre, parentesco y teléfono.
4. **Given** el modal abierto, **When** elige un contacto, escribe el código de asistencia que
   presentan y confirma, **Then** el niño queda "Retirado" con la hora de salida y esa persona.
5. **Given** el modal abierto, **When** lo cierra, no elige contacto o el código no coincide,
   **Then** no se registra la salida y el niño sigue "En aula".
6. **Given** una fecha anterior seleccionada, **When** consulta la lista, **Then** ve ese día sin
   poder modificarlo.
7. **Given** la ficha de un niño, **When** la abre, **Then** ve edad, estado, contactos
   autorizados e historial del día.

---

### Edge Cases

- Quien viene a retirar no está entre los contactos: el niño no se entrega y sigue "En aula". La
  educadora conversa con una persona autorizada; la salida se registra solo cuando llega un
  contacto asociado.
- Ingreso o salida registrados por error: la educadora no puede anularlos; lo corrige un
  administrador fuera de la aplicación y la app muestra el estado corregido.
- La familia perdió u olvidó el código: la app no lo vuelve a mostrar. Un administrador lo
  consulta fuera de la app, tras verificar a la persona, y la salida se registra normalmente.
- Búsqueda sin coincidencias: se indica y se ofrece dar de alta al niño.
- Sin conexión: se informa, no se muestra el registro como guardado y se conservan los datos del
  formulario para reintentar.
- Dos educadoras registran al mismo niño a la vez: solo se acepta un registro y la otra ve el
  estado actualizado.
- Alta de un duplicado (mismo primer nombre, primer apellido y fecha de nacimiento): el
  servicio la rechaza, se informa y se ofrece buscar al niño existente.
- El alta de un niño o contacto no responde a tiempo: antes de reintentar, la app comprueba si
  ya quedó guardado.
- El código generado ya se usó ese día: la app genera otro y reintenta.
- El teléfono ya pertenece a otro contacto del mismo niño: se informa y no se guarda el
  contacto.
- La sesión vence con un formulario abierto: se pide iniciar sesión sin guardar datos a medias.
- Botón atrás de Android con datos sin guardar: se pide confirmación.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE exigir inicio de sesión para ver o modificar datos, únicamente con
  correo y contraseña, y solo para cuentas habilitadas.
- **FR-002**: El sistema DEBE permitir cerrar sesión desde un botón en el encabezado del
  Control de Puerta y DEBE cerrarla cuando venza.
- **FR-003**: El sistema DEBE mostrar la lista de asistencia de una fecha, con hoy por defecto,
  indicando estado y hora de ingreso o salida.
- **FR-004**: Los usuarios DEBEN poder filtrar la lista del día por estado y buscar en ella por
  nombre o apellido del niño.
- **FR-005**: Los usuarios DEBEN poder buscar niños inscritos por nombre o apellido sin importar
  mayúsculas ni tildes, escribiendo al menos 3 caracteres; los resultados se cargan de 10 en 10
  como máximo.
- **FR-006**: El sistema DEBE registrar cada ingreso con niño, fecha, hora, persona que entrega y
  usuario que lo registró.
- **FR-007**: El sistema DEBE permitir un solo ingreso y una sola salida por niño y día.
- **FR-008**: Al confirmar un ingreso, los nombres del niño DEBEN mostrarse sin poder editarse.
- **FR-009**: Los usuarios DEBEN poder agregar un contacto autorizado al registrar un ingreso,
  con nombre, apellido, teléfono y parentesco, hasta 10 contactos por niño. El parentesco se
  elige de la lista que entrega el backend.
- **FR-010**: Los usuarios DEBEN poder dar de alta un niño con primer nombre, primer apellido,
  fecha de nacimiento y un contacto principal; segundo nombre, segundo apellido y contacto
  adicional son opcionales.
- **FR-011**: Al registrar un ingreso, la app DEBE generar un código de asistencia de 1 a 8
  letras o números, único en el día sin distinguir mayúsculas, y mostrarlo para entregarlo a la
  familia. La salida DEBE exigir ese mismo código, escrito por la educadora. La edad del niño se
  calcula a partir de su fecha de nacimiento.
- **FR-012**: El sistema DEBE permitir registrar la salida solo de niños "En aula", con hora,
  persona que retira y usuario que la registró. La persona que retira DEBE elegirse en un modal
  que muestra únicamente los contactos asociados a ese niño; el modal NO DEBE permitir escribir
  ni agregar otra persona.
- **FR-013**: Las fechas anteriores DEBEN ser de solo lectura.
- **FR-014**: El sistema DEBE ofrecer las mismas funciones en web y en Android.
- **FR-015**: El sistema DEBE confirmar cada operación guardada y explicar cada fallo.

### Key Entities *(include if feature involves data)*

- **Usuario**: persona del equipo autorizada para operar la puerta.
- **Niño**: nombres, apellidos y fecha de nacimiento.
- **Contacto autorizado**: nombres, apellidos, teléfono y parentesco; asociado a un niño.
- **Asistencia**: niño y fecha, código de asistencia, ingreso, salida, persona que entrega,
  persona que retira y usuarios que registraron.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Registrar la llegada de un niño inscrito toma menos de 30 segundos.
- **SC-002**: Dar de alta a un niño nuevo toma menos de 2 minutos.
- **SC-003**: El 90% de las educadoras completa un ingreso y una salida al primer intento sin
  ayuda.
- **SC-004**: Un cambio de estado es visible para las demás educadoras en menos de 10 segundos.
- **SC-005**: La lista del día con 100 niños se muestra en menos de 2 segundos.

## Assumptions

- Los usuarios son educadoras y personal autorizado; todos tienen los mismos permisos.
- La administración crea y habilita las cuentas fuera de la aplicación.
- Hay una sola aula.
- Se requiere conexión a internet; el registro sin conexión queda fuera de alcance.
- El código de asistencia se muestra como texto; leer o generar códigos QR queda fuera de
  alcance. No hay un código fijo por niño.
- El documento de identidad parcial que muestra la ficha de ejemplo no se recopila, porque ningún
  formulario de Stitch lo pide.
- Los servicios son los de [contracts/openapi.yaml](../../contracts/openapi.yaml),
  compartidos entre web y Android. El día de asistencia se calcula en la zona horaria de Panamá.
- La sesión dura lo que indique el servicio (1 hora en el contrato) y, al no haber renovación,
  se vuelve a iniciar sesión.
- El contrato ya permite enviar quién retira (`pickupContactId`, FR-012), leerlo en la consulta
  diaria (`/daily-attendance`, `pickupContactId` nullable) y listar los parentescos
  (`/relationship-types`, FR-009 y FR-010).
- La interfaz está en español.
