# Quickstart: Validación del plan

## Prerequisitos

- Node.js compatible con el proyecto
- Dependencias instaladas con `npm install`
- Backend configurado según [openapi.yaml](../../contracts/openapi.yaml)
- Variables de entorno web/Android configuradas con la URL base

## Escenarios

### 1. Inicio de sesión y protección

1. Abrir `/login`.
2. Iniciar sesión con correo y contraseña válidos.
3. Confirmar la navegación a Control de Puerta.
4. Abrir una ruta protegida sin sesión y comprobar el retorno a `/login`.
5. Cerrar sesión desde el encabezado y confirmar que no quedan datos visibles.

### 2. Registro de llegada

1. Buscar con al menos 3 caracteres por nombre o apellido.
2. Confirmar un niño pendiente.
3. Elegir o crear un contacto.
4. Guardar el ingreso.
5. Comprobar `En aula`, hora y código visible.

### 3. Alta de niño

1. Desde el menú abrir el formulario de alta.
2. Completar los campos obligatorios y seleccionar parentesco.
3. Activar/desactivar el contacto adicional.
4. Guardar y buscar el niño creado.

### 4. Consulta y salida

1. Abrir Control de Puerta con la fecha actual.
2. Filtrar por estado y buscar por nombre.
3. Abrir la ficha de un niño en aula.
4. Abrir el modal de salida y elegir un contacto asociado.
5. Escribir el código mostrado al ingreso y confirmar.
6. Comprobar estado retirado, hora y totales actualizados.

### 5. Fecha anterior y estados

1. Seleccionar una fecha anterior.
2. Confirmar que no hay acciones de modificación.
3. Revisar carga, vacío, error y pérdida de conexión.

## Comandos

```powershell
npm test
npm run build
npm run build:android
npm run test:e2e
bash scripts/verify-all.sh
```

Los Playwright deben ejecutarse con perfiles móvil y escritorio. Los resultados esperados están
detallados en [spec.md](./spec.md) y los contratos compartidos en
[openapi.yaml](../../contracts/openapi.yaml).
