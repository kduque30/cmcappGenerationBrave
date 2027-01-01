# Data Model

## Usuario

- `id`: identificador del backend
- `accessToken`: JWT de sesión
- `refreshToken`: token recibido al iniciar sesión
- `expiresIn`: duración de sesión en segundos
- Estado derivado: autenticado si existe una sesión activa

## Niño

- `id`: UUID
- `firstName`: requerido
- `middleName`: opcional
- `lastName`: requerido
- `secondLastName`: opcional
- `birthDate`: requerido, no puede ser futura
- `age`: derivada en el backend
- `contacts`: lista de contactos asociados
- `inClass`: estado derivado del registro de hoy
- `deliveryContactId`: contacto que realizó la entrega hoy

Validaciones:

- primer nombre y primer apellido requeridos
- fecha de nacimiento válida y no futura
- duplicado por primer nombre, primer apellido y fecha de nacimiento
- máximo 10 contactos asociados

## Contacto

- `id`: UUID
- `firstName`: requerido
- `middleName`: opcional
- `lastName`: requerido
- `secondLastName`: opcional
- `phone`: opcional
- `relationship`: `{ id, name }`

Validaciones:

- teléfono único entre los contactos del mismo niño
- teléfono, nombre y apellido no pueden duplicarse ambiguamente
- el parentesco debe existir en `relationship-types`

## Asistencia

- `childId`: UUID
- `classDate`: fecha en `America/Panama`
- `attendanceCode`: 1–8 caracteres alfanuméricos
- `inClass`: boolean
- `deliveryContactId`: UUID opcional
- `pickupContactId`: UUID opcional
- `createdAt`: ingreso
- `checkedOutAt`: salida opcional

Transiciones:

1. Sin registro de hoy → ingreso crea el registro y activa `inClass`
2. En aula → salida fija `pickupContactId`, `checkedOutAt` y desactiva `inClass`
3. Retirado → no admite nuevo ingreso el mismo día
4. Fecha anterior → lectura solamente

## Estado de UI

- `idle | loading | ready | empty | submitting | success | error | offline`
- Los formularios deben conservar entradas en error o pérdida de conexión
- Los fallos HTTP deben traducirse a mensajes visibles sin exponer secretos ni respuestas técnicas
