# FinTrack-5

Backend de gestión financiera (empresas, usuarios, cuentas, conceptos y movimientos) expuesto mediante GraphQL, con autenticación JWT y autorización por roles y permisos.

## Descripción

FinTrack-5 separa la API GraphQL, la lógica de negocio, el acceso a datos y la persistencia en capas. Cada petición autentica al usuario con un token JWT y evalúa, contra la base de datos, si el rol activo de su membresía tiene el permiso que exige la operación.

## Integrantes

- David Morales
- Edwuard Chay
- Fabrizio Rodriguez

## Arquitectura

    GraphQL -> Services -> Repositories -> SQLAlchemy -> PostgreSQL

- **GraphQL** (`graphql_api/`): recibe queries y mutations y obtiene la identidad desde el token.
- **Services** (`services/`): reglas de negocio, validaciones y autorización (`exigir_permiso`).
- **Repositories** (`repositories/`): operaciones de acceso a datos.
- **SQLAlchemy** (`models/`): mapeo entre objetos y tablas.
- **PostgreSQL**: almacenamiento persistente.

## Tecnologías

Python 3.11, FastAPI, Strawberry GraphQL, SQLAlchemy, PostgreSQL 16, Alembic, PyJWT, pwdlib/Argon2, Docker y Docker Compose. Las dependencias se declaran en `requirements.txt`.

## Estructura del proyecto

    FinTrack-5/
    ├── alembic/               migraciones y configuración de Alembic
    ├── dashboard/             frontend Vite + React + TypeScript (Unidad III)
    ├── database/              conexión a PostgreSQL
    ├── docs/                  guías y documentación de la Unidad III
    ├── graphql_api/           esquema, resolvers y contexto (identidad por token)
    ├── models/                modelos SQLAlchemy
    ├── repositories/          acceso a datos
    ├── security/              JWT y hash de contraseñas
    ├── services/              lógica de negocio y autorización
    ├── scripts/               setup, limpieza y reproductores de evidencias
    ├── tests/                 suites de las Actividades 5, 6, 7 y 13
    ├── variables/             variables de las operaciones de la Actividad 5
    ├── variables_actividad6/  variables de la Actividad 6
    ├── variables_actividad7/  variables de los balances de la Actividad 7
    ├── evidencias/            capturas y transcripciones por actividad
    ├── operaciones.graphql, operaciones_actividad6.graphql, operaciones_actividad7.graphql, comprobaciones.sql
    ├── evidencias.md, evidencias_actividad7.md, investigacion.md
    └── compose.yaml, compose.test.yaml, Dockerfile, requirements.txt, README.md

## Configuración del entorno

Desde Windows CMD, copia las plantillas y sustituye los marcadores `CAMBIAR-*` por valores ficticios propios:

    copy .env.example .env
    copy .env.test.example .env.test

- `.env`: entorno de desarrollo (contenedores `fastapi-api-actividad5`, `postgres-actividad5` y `pgadmin-actividad5`, base `actividad5`).
- `.env.test`: entorno de pruebas aislado (contenedores `fintrack5-test-*`, base `fintrack5_test`, sin puertos publicados).
- `JWT_SECRET` es obligatorio en ambos entornos; el algoritmo (HS256) y la vigencia (30 minutos) son fijos en `security/jwt.py`.
- Las plantillas solo contienen valores ficticios; no compartas ni versiones los archivos `.env` reales (`gitignore` ya los excluye).

## Ejecución con Docker

    docker compose up -d     # iniciar los servicios de desarrollo
    docker compose ps        # comprobar su estado

| Servicio | URL local |
|---|---|
| API | http://localhost:8002 |
| GraphQL | http://localhost:8002/graphql |
| PostgreSQL | localhost:5434 |
| pgAdmin | http://localhost:5052 |

## Migraciones

    docker compose exec api alembic upgrade head
    docker compose exec api alembic current

La revisión actual es `4d2a7c9e1b30 (head)` (tabla `idempotency_keys`, Unidad III · Actividad 13).

## Autenticación y seguridad

- `login` es público y responde `AuthPayload { token, tokenType, user }`. El `user` mínimo (`id`, `name`, `email`) nunca expone el hash y un login rechazado no entrega token.
- El token es un JWT firmado con **HS256** y vigencia de **30 minutos**; su payload contiene únicamente `companyUserId`, `companyId` y `exp` (UTC).
- El secreto se lee exclusivamente de `JWT_SECRET` (sin valor por defecto) y nunca se registra.
- Las 30 operaciones protegidas (15 queries y 15 mutations) dejaron de recibir la identidad en el cuerpo; se envía el token en la cabecera:

      Authorization: Bearer <token>

  El contexto valida firma, expiración, membresía y usuario activos, y la correspondencia del `companyId` del token con la empresa de la membresía.
- La autorización no depende del token: cada operación exige un permiso del catálogo y el rol activo se consulta en la base de datos en cada petición, por lo que un token anterior refleja de inmediato un cambio de rol.
- Las contraseñas se almacenan con hash Argon2.

## Pruebas

Todas las suites se ejecutan **solo** contra el entorno de pruebas aislado `fintrack5_test` (guardas `DB_NAME=fintrack5_test`, `DB_HOST=postgres` y revisión de Alembic `4d2a7c9e1b30`). Nunca contra la base de desarrollo `actividad5`.

    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m unittest tests.test_control_acceso_rol -v       # Actividad 6: 20/20 OK
    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m unittest tests.test_configuracion_permisos -v   # Actividad 5: 18/18 OK
    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m scripts.pruebas_actividad4                      # Actividad 4: 34/34 APROBADOS

Para preparar o limpiar los datos ficticios (mismas guardas; la limpieza simula primero y aplica solo con `--confirm`), la invocación sobre el overlay de pruebas es:

    docker compose -p fintrack5_test --env-file .env.test -f compose.yaml -f compose.test.yaml exec -T -e PYTHONPATH=/app api python /app/scripts/setup_pruebas.py

    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m unittest tests.test_actividad13 -v              # Unidad III, Act. 13: 14/14 OK
    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m unittest tests.test_bootstrap_fintrack_demo -v  # Bootstrap FinTrack Demo: 4/4 OK
    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m unittest tests.test_actividad15 -v              # Unidad III, Act. 15: 13/13 OK

El frontend tiene su propia validación, desde `dashboard/`:

    cd dashboard
    npm run lint
    npm run typecheck
    npm test
    npm run build

## Actividad 7: balances por cuenta y balance general

### Objetivo

Convertir los movimientos registrados (cuenta, concepto, tipo, importe, fecha de operación) en respuestas de balance calculadas en el servidor. El cliente no suma importes: recibe el saldo inicial, los ingresos y egresos del periodo, el profit, el saldo final y la marca de números rojos con la misma regla para cualquier pantalla.

### Consultas

Ambas son de solo lectura. Obtienen la empresa desde la membresía autenticada (nunca desde un argumento `companyId`) y exigen los permisos `accounts.read` y `transactions.read`.

#### `accountBalance(accountId: ID!, fromDate: Date!, toDate: Date!): AccountBalance!`

Devuelve el balance de una cuenta de la empresa autenticada. Incluye cuentas activas e inactivas, y cuentas sin movimientos (con importes en cero).

Campos: `accountId`, `accountName`, `isActive`, `openingBalance`, `totalIncome`, `totalExpense`, `profit`, `closingBalance`, `isInRed`, `currency`.

#### `generalBalance(fromDate: Date!, toDate: Date!): GeneralBalance!`

Devuelve el balance consolidado de todas las cuentas de la empresa autenticada. La colección `accounts` se ordena por `accountId` ascendente y los totales se derivan de esos mismos balances.

Campos: `companyId`, `fromDate`, `toDate`, `openingBalance`, `totalIncome`, `totalExpense`, `profit`, `closingBalance`, `accountsInRed`, `isInRed`, `currency`, `accounts`.

`companyId` es un campo de salida de tipo `ID!`. Su valor procede de la empresa de la identidad autenticada que ya usa el resolver para ejecutar la consulta; no es un argumento y el cliente no puede sustituirlo. La consulta solo acepta `fromDate` y `toDate`.

### Reglas de cálculo

- `openingBalance`: ingresos activos anteriores al inicio del periodo menos egresos activos anteriores al inicio.
- `totalIncome`: suma de ingresos activos dentro del periodo.
- `totalExpense`: suma de egresos activos dentro del periodo.
- `profit = totalIncome - totalExpense`.
- `closingBalance = openingBalance + profit`.
- `isInRed = closingBalance < 0` (cero no está en rojo).
- `accountsInRed`: número de cuentas con `closingBalance` estrictamente negativo.
- `currency`: `MXN`.

Los movimientos inactivos no participan. Las relaciones con conceptos no se unen a la agregación para evitar duplicar importes. Una empresa sin cuentas devuelve `accounts: []`, importes `0.00`, `accountsInRed: 0` e `isInRed: false`.

### Números rojos

Una cuenta está en números rojos cuando su saldo final es negativo (`closingBalance < 0`). El indicador general `isInRed` se calcula sobre el saldo final consolidado de la empresa, no sobre el número de cuentas negativas. Por eso una empresa puede tener `isInRed: false` y, a la vez, `accountsInRed: 1` si una cuenta individual cierra en negativo pero el consolidado es positivo.

### Ejemplo de referencia Banco/Caja

Datos del caso B01 (periodo 2026-10-26 a 2026-10-30):

| Cuenta | Saldo inicial | Ingresos | Gastos | Profit | Saldo final | En rojo |
|---|---:|---:|---:|---:|---:|---|
| Banco | 1,000.00 | 3,000.00 | 2,200.00 | 800.00 | 1,800.00 | No |
| Caja | 0.00 | 500.00 | 700.00 | -200.00 | -200.00 | Sí |
| Ahorro | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | No |
| **Balance general** | **1,000.00** | **3,500.00** | **2,900.00** | **600.00** | **1,600.00** | **No** |

Caja está en números rojos (`closingBalance = -200.00`) aunque el balance general sea positivo (`closingBalance = 1,600.00`, `accountsInRed = 1`, `isInRed = false`): el indicador general depende del saldo final consolidado, mientras que `accountsInRed` cuenta las cuentas individualmente negativas.

### Fechas y zona horaria

`fromDate` y `toDate` son obligatorios y se interpretan como días completos UTC. El intervalo es `transaction_date >= fromDate 00:00:00` y `transaction_date < (toDate + 1 día) 00:00:00`. Se usa siempre `transaction_date`, nunca `captured_at`. Si `fromDate` es posterior a `toDate`, la consulta devuelve un error controlado.

`transactionDate` (fecha de la operación, aportada al registrar el movimiento) y `capturedAt` (instante en que el servidor guardó el registro) se conservan como campos distintos. Los balances usan `transactionDate`; un movimiento capturado hoy pero con fecha de operación anterior se contabiliza en el periodo de su fecha de operación.

### Precisión decimal

Los importes se agregan y se calculan con `Decimal`; no se convierten a `float`. Cada valor se cuantiza a dos decimales con `ROUND_HALF_UP` antes de construir la respuesta, por lo que todos los importes monetarios se devuelven con formato de dos decimales (por ejemplo `1800.00`, `-200.00`, `0.00`).

### Autenticación y permisos

Ambas consultas requieren un JWT válido con membresía y usuario activos. La empresa se toma de la membresía autenticada. Un token ausente, alterado o vencido no permite consultar. Retirar `transactions.read` impide ambas consultas. El rol `CONSULTA` puede leer balances con sus permisos actuales, pero no registrar movimientos. Una cuenta de otra empresa se trata igual que una cuenta inexistente (`La cuenta no existe`) para no revelar su existencia.

### Operaciones y variables GraphQL

- [`operaciones_actividad7.graphql`](operaciones_actividad7.graphql): `BalanceCuenta`, `BalanceGeneral`, `RegistrarMovimientoConFecha` y `EliminarMovimiento`.
- [`operaciones.graphql`](operaciones.graphql): incluye al final las operaciones `BalanceCuenta` y `BalanceGeneral`.
- [`variables_actividad7/balance_cuenta.json`](variables_actividad7/balance_cuenta.json) y [`variables_actividad7/balance_general.json`](variables_actividad7/balance_general.json): variables de ejemplo (fechas y un `accountId` ficticio). No contienen tokens ni credenciales.

### Pruebas de la Actividad 7

La suite `tests/test_balances.py` contiene los casos B01–B16. Se ejecuta solo contra el entorno aislado `fintrack5_test`:

    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m unittest tests.test_balances -v

Los datos de referencia se crean en empresas propias de la suite y se eliminan al finalizar. Antes de ejecutar, las guardas comprueban `DB_NAME=fintrack5_test`, `DB_HOST=postgres`, `current_database()`, la revisión de Alembic `4d2a7c9e1b30` y la disponibilidad de la API de pruebas; si algo no coincide, la suite aborta. No se deben ejecutar `setup_pruebas.py`, `limpiar_pruebas.py` ni `docker compose down -v` para preparar la ejecución: la suite no los necesita y podrían afectar datos ajenos.

Resultado real de la ejecución vigente (2026-10-29): **16/16 casos aprobados**, `Ran 16 tests in 2.533s`, `OK`, código de salida **0**. La salida completa está en [`evidencias/actividad7/B01_B16.txt`](evidencias/actividad7/B01_B16.txt).

Se conserva la ejecución histórica anterior a la prueba de `companyId` (15/15, `Ran 15 tests in 2.532s`, `OK`) en [`evidencias/actividad7/B01_B15.txt`](evidencias/actividad7/B01_B15.txt), sin modificar su contenido. El estado de cada caso está en [`evidencias_actividad7.md`](evidencias_actividad7.md).

> **Nota de sincronización:** el contenedor `fintrack5-test-api` ejecuta una copia del código creada al construir la imagen (no monta el árbol de trabajo). Si el código cambió después de esa construcción, reconstruya la imagen de pruebas o copie los archivos modificados antes de ejecutar la suite; de lo contrario se ejecutaría la versión anterior.

### Evidencias y capturas

La transcripción real de la suite está en `evidencias/actividad7/`. Las capturas
manuales de la Actividad 7 ya están guardadas en `evidencias/actividad7/capturas/`:

1. `01_implementacion_balances.png`
2. `02_graphql_y_pruebas.png`
3. `03_resultado_B01_B16.png` (y una variante `03.1_resultado_B01_B16.png`)

No se modificó su contenido en la subetapa 3.7.

### Diferencias respecto al enunciado

- **Motor de base de datos:** el enunciado menciona MySQL; el proyecto utiliza **PostgreSQL 16** y no se migró. Esta diferencia se documenta de forma transparente y requiere confirmación del docente.
- **Campo adicional:** `AccountBalance.currency` no forma parte del contrato mínimo del enunciado; se conserva como campo extra (superconjunto) y no rompe las consultas solicitadas.

## Dashboard financiero — Unidad III, Actividad 1

El dashboard es el frontend del sistema: una pantalla que consume la API GraphQL
para mostrar, en un periodo elegido, el saldo inicial, los ingresos, los egresos,
la utilidad, el saldo final y el detalle por cuenta. El cliente no recalcula
importes: los recibe calculados del backend.

- **Stack:** Vite, React, TypeScript y Apollo Client 3.x.
- **Autenticación:** mutación `login`; el JWT se conserva solo en memoria y se
  envía como `Authorization: Bearer` en cada operación.
- **Consulta:** `generalBalance(fromDate, toDate)`; la empresa se deriva del token
  y no se envía como argumento.
- **Periodo de demostración:** `2026-10-26` a `2026-10-30` (días completos UTC).
  El valor por defecto es el mes UTC actual.
- **Usuario de demostración:** `demo_b01@test.local`, de la empresa aislada
  `FinTrack-5 Demo B01` (`companyId = 53`). La contraseña se obtiene del
  mecanismo local de pruebas (`scripts/setup_pruebas.py`) y no se documenta.
- **Datos de demostración:** conjunto B01 aislado creado con
  [`scripts/datos_demostracion_b01.py`](scripts/datos_demostracion_b01.py), sin
  modificar la empresa #11 ni usuarios existentes. La conciliación está en
  [`docs/unidad3_actividad1/calculo_manual.md`](docs/unidad3_actividad1/calculo_manual.md).
- **Indicador global de riesgo:** el resumen muestra «Sin riesgo global» o
  «Riesgo financiero global» a partir de `isInRed`, y el conteo exacto de
  `accountsInRed` con singular o plural. El caso `isInRed = false` con
  `accountsInRed > 0` se presenta como riesgo individual, sin contradecir el
  estado global. No se recalcula el riesgo en el cliente.
- **Token inválido o expirado:** si `generalBalance` rechaza la autenticación, el
  hook ejecuta `logout('expired')` una sola vez, limpia el token y la caché de
  Apollo, vuelve al login y descarta los importes anteriores. Los errores
  `forbidden`, de red, GraphQL ajenos a autenticación y de fechas no cierran la
  sesión. La evidencia real está en
  [`capturas/10_token_invalido_1440x900.png`](evidencias/unidad3_actividad1_dashboard/capturas/10_token_invalido_1440x900.png)
  y [`resultados/token_invalido_respuesta.txt`](evidencias/unidad3_actividad1_dashboard/resultados/token_invalido_respuesta.txt).

### Resultado real del periodo B01

Consulta real con `demo_b01@test.local` (empresa #53), verificada contra el
backend y conciliada manualmente:

| Indicador | Valor real |
|---|---:|
| Saldo inicial | 1000.00 |
| Ingresos | 3500.00 |
| Egresos | 2900.00 |
| Utilidad | 600.00 |
| Saldo final | 1600.00 |
| Cuentas en rojo | 1 (Caja: -200.00) |
| Riesgo global | false |

Respuesta íntegra:
[`resultados/general_balance_2026-10-26_2026-10-30.json`](evidencias/unidad3_actividad1_dashboard/resultados/general_balance_2026-10-26_2026-10-30.json).
Capturas del periodo:
[`11_dashboard_b01_1440x900.png`](evidencias/unidad3_actividad1_dashboard/capturas/11_dashboard_b01_1440x900.png)
y
[`12_detalle_cuentas_b01_1440x900.png`](evidencias/unidad3_actividad1_dashboard/capturas/12_detalle_cuentas_b01_1440x900.png).

### Ejecución del dashboard

    cd dashboard
    npm install
    npm run dev

Abrir <http://localhost:5173>. Vite reenvía `/graphql` a la API temporal en
`http://127.0.0.1:8001/graphql`; el procedimiento para habilitarla está en
[`docs/acceso-temporal-api-pruebas.md`](docs/acceso-temporal-api-pruebas.md).

### Validación del dashboard

    cd dashboard
    npm run lint
    npm run typecheck
    npm test
    npm run build

## Dashboard administrativo — Unidad III, Actividad 2 (Actividad #13)

Es la misma aplicación de la actividad 1, con el mismo login y el mismo API. Un menú separa el **Dashboard financiero** del **Dashboard administrativo**, que tiene tres secciones: **Usuarios** (membresías, rol en solo lectura, alta y baja lógica), **Cuentas** (lista, filtros y alta) y **Conceptos** (catálogo, alta y conceptos permitidos por cuenta). Cada botón de alta aparece solo si el rol de la sesión tiene el permiso de escritura correspondiente.

- **Parte 1, idempotencia:** `createTransaction` acepta `idempotencyKey`. La llave se guarda en `idempotency_keys` (índice único empresa + operación + llave, con el hash del cuerpo) en el mismo `COMMIT` que el movimiento. Si se repite la misma llave, la respuesta es el mismo movimiento; si llega con otros datos, se rechaza.
- **Cómo se entra y rol usado:** login → menú *Dashboard administrativo*. Escritura probada con `ADMINISTRADOR` (`david.morales@tecdesoftware.edu.mx`) y lectura con `CONSULTA` (`luis.chay@tecdesoftware.edu.mx`).
- **Cuatro cuentas de FinTrack Demo:** `scripts/bootstrap_fintrack_demo.py` (plan de solo lectura por defecto, `--aplicar` en una sola transacción, `--verificar`).
- **Importante:** después de actualizar el código hay que reconstruir la imagen de la API (`docker compose up -d --build`) y aplicar la migración (`alembic upgrade head`).

Guía completa (puesta en marcha, bootstrap, comprobación y capturas): [`docs/unidad3_actividad13/README.md`](docs/unidad3_actividad13/README.md). Operaciones GraphQL: `operaciones_actividad13.graphql` y `variables_actividad13/`.

## Matriz de roles y permisos — Unidad III, Actividad 3 (Actividad #14)

La matriz de roles y permisos se agrega al mismo dashboard:

- **Roles y permisos** responde «¿qué puede hacer cada puesto?» con una
  cuadrícula de 4 roles por 10 permisos. Al guardar una columna se llama
  `setRolePermissions`.
- La columna **Rol** de Usuarios responde «¿qué puesto tiene esta persona?».
  Al guardar se llama `assignRole`.
- **Cómo se abre:** login → *Dashboard administrativo → Roles y permisos*,
  o directo con `#/admin/roles`.
- **Quién edita la matriz:** `ADMINISTRADOR` (`david.morales@tecdesoftware.edu.mx`).
- **Quién comprueba el efecto:** `CAPTURISTA`
  (`alexander.rodriguez@tecdesoftware.edu.mx`) y un segundo capturista. En
  Cuentas aparece Nueva cuenta.
- **Backend:** solo se agregaron `activeOnly` en `roles` y `permissions`, el
  `permission` anidado en `rolePermissions` y el `role` en la respuesta de
  `assignRole`. Hay que reconstruir la imagen (`docker compose up -d --build`).

Guía completa: [`docs/unidad3_actividad14/README.md`](docs/unidad3_actividad14/README.md).
Evidencias: [`evidencias/unidad3_actividad14/evidencias.md`](evidencias/unidad3_actividad14/evidencias.md).
Operaciones GraphQL: `operaciones_actividad14.graphql` y `variables_actividad14/`.

## Gráficas financieras — Unidad III, Actividad 4 (Actividad #15)

La misma aplicación agrega el grupo **Gráficas** al menú, con dos vistas:

- **Por cuenta** (`#/graficas/cuenta`): ingresos y egresos diarios con la
  línea del saldo acumulado de la cuenta elegida, y la comparación del saldo
  inicial y final de todas las cuentas (barras horizontales; los saldos
  negativos van en rojo y con texto).
- **Empresa** (`#/graficas/empresa`): la gráfica global de todas las cuentas
  junto a los indicadores de la actividad 1.
- **Backend:** dos consultas nuevas, `accountFinancialSeries` y
  `companyFinancialSeries`. Devuelven un punto por día con `Decimal` y exigen
  `accounts.read` y `transactions.read`. La empresa sale del token y el último
  saldo coincide con el balance. No hay migración nueva.
- **Biblioteca:** Recharts 3. Después de actualizar el código hay que correr
  `npm install` en `dashboard/` y reconstruir la imagen de la API
  (`docker compose up -d --build`).
- **Datos:** el conjunto de control B01 y el conjunto de visualización
  `scripts/datos_visualizacion_a15.py` (semilla fija, 30 días). Detalle en
  [`datos_demo.md`](datos_demo.md).

Guía completa: [`docs/unidad3_actividad15/README.md`](docs/unidad3_actividad15/README.md).
Guion de la exposición: [`docs/unidad3_actividad15/guion_exposicion.md`](docs/unidad3_actividad15/guion_exposicion.md).
Evidencias G01–G10: [`evidencias/unidad3_actividad15/evidencias.md`](evidencias/unidad3_actividad15/evidencias.md).
Reporte técnico: `docs/unidad3_actividad15/reporte_actividad_15_equipo.pdf`.
Operaciones GraphQL: `operaciones_actividad15.graphql` y `variables_actividad15/`.

### Documentación y entregables de la Unidad III

- [`dashboard/README.md`](dashboard/README.md): referencia técnica del frontend.
- [`docs/unidad3_actividad1/guion_exposicion.md`](docs/unidad3_actividad1/guion_exposicion.md): guion de la demostración para los tres integrantes.
- [`docs/unidad3_actividad1/calculo_manual.md`](docs/unidad3_actividad1/calculo_manual.md): referencia del profesor, respuesta real y conciliación manual del periodo B01.
- [`docs/unidad3_actividad1/boceto_dashboard.svg`](docs/unidad3_actividad1/boceto_dashboard.svg) y [`boceto_dashboard.png`](docs/unidad3_actividad1/boceto_dashboard.png): boceto editable y su exportación.
- [`evidencias/unidad3_actividad1_dashboard/evidencias.md`](evidencias/unidad3_actividad1_dashboard/evidencias.md): capturas, resultados de validación, casos cubiertos por pruebas y limitaciones de los datos reales.

## Actividades

| Actividad | Propósito | Resultado | Evidencias |
|---|---|---|---|
| 3 | Autorización con roles y control de acceso por empresa | Matriz funcional 89/89 registros y suite de corrección 63/63 (pruebas distintas) | [`funcionales/`](evidencias/actividad3/funcionales/) y [`correcciones/`](evidencias/actividad3/correcciones/) |
| 4 | Configuración de permisos por roles vía GraphQL | Runner 34/34; matriz oficial 10/8/4/4 (26 permisos activos) | [`evidencias/actividad4/`](evidencias/actividad4/) |
| 5 | Contrato GraphQL para configurar permisos (`permissionCatalog`, `previewRolePermissions`, `setRolePermissions`) | Suite 18/18; evidencias E01–E10 y cierre de publicación | [`evidencias/actividad5_configuracion_permisos/`](evidencias/actividad5_configuracion_permisos/), [`evidencias.md`](evidencias.md) |
| 6 | Control de acceso según el rol: identidad desde JWT | Suite 20/20; evidencias E01–E10 | [`evidencias/actividad6_control_acceso/`](evidencias/actividad6_control_acceso/) |
| 7 | Balances por cuenta y balance general (`accountBalance`, `generalBalance`) | Implementado; suite B01–B16 16/16 en el entorno Docker aislado | [`evidencias_actividad7.md`](evidencias_actividad7.md), [`B01_B16.txt`](evidencias/actividad7/B01_B16.txt) |
| Unidad III – 4 (#15) | Gráficas por cuenta y de la empresa (`accountFinancialSeries`, `companyFinancialSeries`, Recharts) | Backend 13/13 (G01–G10); dashboard 171/171 pruebas, lint, typecheck y build correctos | [`evidencias/unidad3_actividad15/`](evidencias/unidad3_actividad15/) |
| Unidad III – 1 | Dashboard financiero conectado a GraphQL (login, balance por periodo, indicadores, indicador global de riesgo, cuentas) | Implementado y validado: lint y typecheck sin errores, 140/140 pruebas, build correcto; conjunto B01 real y flujo de token inválido | [`evidencias/unidad3_actividad1_dashboard/`](evidencias/unidad3_actividad1_dashboard/) |

Notas: las 30 operaciones protegidas de la Actividad 6 conservan la llamada a `exigir_permiso` sobre un catálogo global de roles y permisos, y `createCompany` y el primer `createCompanyAdmin` no están expuestos como operaciones GraphQL. Las evidencias E01–E10 de la Actividad 5 se capturaron con su contrato histórico (`actorCompanyUserId`); `operaciones.graphql` y `variables/` se actualizaron al contrato autenticado. El enunciado menciona MySQL, pero el proyecto conserva PostgreSQL 16.

## Evidencias

Las evidencias están en [`evidencias/`](evidencias/): capturas del entorno de pruebas y de las validaciones de negocio en la raíz, y transcripciones por actividad en las subcarpetas de las Actividades 3 a 7. La Actividad 6 incluye E01–E10, `resumen_actividad6.json` y el registro de la validación final en [`validacion_final.txt`](evidencias/actividad6_control_acceso/validacion_final.txt); la Actividad 7 conserva la ejecución vigente de la suite en [`B01_B16.txt`](evidencias/actividad7/B01_B16.txt) y la ejecución histórica anterior a `companyId` en [`B01_B15.txt`](evidencias/actividad7/B01_B15.txt). Las capturas manuales de la Actividad 7 están en [`evidencias/actividad7/capturas/`](evidencias/actividad7/capturas/).

Las evidencias de la Unidad III, Actividad 1 (capturas reales, resultados de lint, typecheck, pruebas, build, JSON de GraphQL y estado de Git) están en [`evidencias/unidad3_actividad1_dashboard/evidencias.md`](evidencias/unidad3_actividad1_dashboard/evidencias.md).

## Estado del proyecto

- **Implementado**: gestión de empresas, usuarios, membresías empresa-usuario, cuentas, conceptos y movimientos; autenticación JWT; autorización por roles con scope por empresa; contrato de configuración de permisos de la Actividad 5; control de acceso de la Actividad 6 (identidad desde token en las 30 operaciones protegidas); balances de la Actividad 7 (`accountBalance` y `generalBalance`, con `GeneralBalance.companyId`); y dashboard financiero de la Unidad III (login, consulta por periodo, cinco indicadores, indicador global de riesgo, detalle por cuenta, estados, accesibilidad y responsive).
- **Verificado**: suite B01–B16 16/16 en `fintrack5_test` (2026-11-11), `Ran 16 tests in 2.544s`, `OK`, código de salida 0; esquema con `companyId: ID!` y `generalBalance` sin argumento `companyId`; base sin residuos y conteos previos conservados. Dashboard: lint y typecheck sin errores, 14 archivos y 140 pruebas aprobadas, build de producción correcto (2026-11-11). Consulta real B01 conciliada: 1000/3500/2900/600/1600, una cuenta en rojo y `isInRed = false`.
- **Pruebas registradas**: Actividad 4 (34/34), Actividad 5 (18/18), Actividad 6 (20/20), Actividad 7 (16/16) y dashboard (140/140), además de la matriz funcional y las suites de corrección de la Actividad 3.
- **Pendiente manual**: publicar (`git push`) los commits locales de la Actividad 12, a la espera de autorización expresa. El árbol de trabajo queda limpio tras los commits.
- **Deuda explícita**: la idempotencia de `setup_pruebas.py` con dry-run de `limpiar_pruebas.py` y la verificación de rollback por inyección de fallo no se dan por aprobadas; véase [`evidencias/actividad3/correcciones/03_pendientes_y_validaciones.txt`](evidencias/actividad3/correcciones/03_pendientes_y_validaciones.txt).

## Control de versiones

`main` y `origin/main` apuntaban al commit
`f52266d` («chore: add unit 3 team submission package») antes del cierre de la
Actividad 12. Las subetapas 3.1 a 3.7 del dashboard están publicadas en ese
historial. Los cambios de la Actividad 12 (conjunto B01, corrección del token
inválido, pruebas, capturas, documentación y paquete de entrega) quedaron
preparados en commits locales sobre `main`; el push a GitHub permanece pendiente
de autorización expresa. El detalle verificable está en
[`evidencias/unidad3_actividad1_dashboard/resultados/git_publicacion_final.txt`](evidencias/unidad3_actividad1_dashboard/resultados/git_publicacion_final.txt)
y el SHA-256 del ZIP en [`SHA256SUMS.txt`](SHA256SUMS.txt).

## Referencias

Documentación oficial de GraphQL, FastAPI, Strawberry GraphQL, SQLAlchemy, Alembic, PostgreSQL y PyJWT, junto con el material de clase.
