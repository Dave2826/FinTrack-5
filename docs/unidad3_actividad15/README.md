# Unidad III · Actividad 4 (Actividad #15) — Visualización gráfica de información financiera

Guía de entrega del equipo. El enunciado oficial es
`unidad3_actividad_4.pdf` (semana del 30 de noviembre al 4 de diciembre de
2026; entrega el martes 1 de diciembre a las 11:59 p. m.; exposición el
miércoles 2 de diciembre).

> **Base de datos.** El enunciado dice MySQL; el proyecto usa PostgreSQL 16
> desde el Parcial I. Las reglas se cumplen igual: una sola fuente de verdad,
> la misma base de las actividades anteriores, sin tablas nuevas para las
> gráficas (no hay migración en esta actividad).

## 1. Qué se agregó

### Backend: dos consultas nuevas

| Consulta | Qué devuelve | Permisos |
|---|---|---|
| `accountFinancialSeries(accountId, fromDate, toDate)` | Un punto por día de una cuenta: ingresos, egresos, neto y saldo acumulado | `accounts.read` y `transactions.read` |
| `companyFinancialSeries(fromDate, toDate)` | Lo mismo para todas las cuentas de la empresa del token | `accounts.read` y `transactions.read` |

El contrato es el de la sección 4 del enunciado (`FinancialPoint`,
`AccountFinancialSeries`, `CompanyFinancialSeries`). Reglas que cumple:

- fechas en orden ascendente y **un punto por día**, aunque el día esté en
  cero (un día vacío conserva el saldo del día anterior);
- `net = totalIncome − totalExpense`; el primer saldo parte de
  `openingBalance` y cada día suma su `net`;
- el último saldo coincide con `closingBalance`: el servicio lo verifica
  antes de responder;
- todo con `Decimal`; solo movimientos activos; la fecha es
  `transactionDate`;
- la empresa sale del token: `companyFinancialSeries` no recibe
  `companyId`, y una cuenta de otra empresa se rechaza con el mismo mensaje
  que una inexistente («La cuenta no existe»);
- periodo máximo de 366 días por consulta.

Dónde está cada parte:

| Parte | Archivo |
|---|---|
| Agrupación por día (`GROUP BY` sobre `transactionDate`) | `repositories/balance_repository.py` → `list_daily_movement_rows` |
| Validación del periodo y permisos | `services/balance_service.py` → `_validar_periodo_serie`, y las reglas de `account_balance_service` / `general_balance_service`, que las series reutilizan |
| Armado de los puntos (días vacíos, saldo acumulado) | `services/balance_service.py` → `construir_puntos` |
| Tipos y resolvers GraphQL | `graphql_api/schema.py` |

Los saldos inicial y final de cada serie los calcula la misma consulta del
balance de la Actividad 7. Por eso la gráfica no puede contar una historia
distinta a la de los indicadores.

### Dashboard: sección Gráficas

Biblioteca: **Recharts 3** (`recharts` en `dashboard/package.json`). Dibuja
en SVG dentro de React y recibe los puntos ya calculados por el backend.

```
Login
  └── Aplicación
        ├── Dashboard financiero
        ├── Gráficas
        │     ├── Por cuenta      #/graficas/cuenta
        │     └── Empresa         #/graficas/empresa
        └── Dashboard administrativo
              ├── Usuarios · Cuentas · Conceptos · Roles y permisos
```

- **Por cuenta (3.1).** El selector de cuenta sale de `accounts` de la
  empresa de la sesión. Hay dos gráficas:
  - una combinada: barras de ingresos y egresos diarios con la línea del
    saldo acumulado de la cuenta;
  - una comparación con barras horizontales: saldo inicial y final de cada
    cuenta, sacados de `generalBalance.accounts`, ordenados por `accountId`.
    No es un pastel.
- **Empresa (3.2).** Muestra la gráfica global y, arriba, los indicadores de
  la actividad 1 (saldo inicial, ingresos, egresos, utilidad, saldo final,
  estado y cuentas en rojo).
- **Periodo compartido.** `src/period/` guarda un solo rango para el
  dashboard financiero y las gráficas. La validación sigue en
  `lib/dateRange.ts`, sin repetirse en cada componente.
- **Comprobaciones visibles.** Debajo de cada gráfica, la pantalla compara el
  último punto con el cierre del balance y muestra la suma de cierres contra
  el cierre general («✓ Coinciden»). La suma se hace en centavos con
  `BigInt`, sin punto flotante.
- **Presentación.** Cada gráfica cumple con lo que pide el enunciado:
  - la pregunta que responde como título, el periodo visible, la leyenda y
    los ejes con nombre;
  - importes en MXN, con tooltips de dos decimales;
  - sin animaciones y con 380 px de alto, para que se lea al proyectarla;
  - estados de carga, error y vacío;
  - una tabla con los mismos datos («Ver los datos de la gráfica en una
    tabla»).
- **Colores.** Ingresos en aqua, egresos en naranja con rayado y saldo en
  azul con marcadores. Así las tres series se distinguen sin depender solo
  del tono; los tres colores están validados para daltonismo.
- **Saldos negativos.** Se marcan en rojo y siempre con texto: «▼ Termina en
  rojo», «(en rojo)».
- **Menú.** El grupo Gráficas aparece solo si el rol tiene `accounts.read` y
  `transactions.read`. El rol CONSULTA de la matriz inicial lo ve.
- **Corrección menor.** El nombre de la empresa y el rol del encabezado ahora
  se leen sobre el fondo oscuro (antes salían casi invisibles).

## 2. Puesta en marcha (Windows CMD, desde la raíz del repo)

Hay que reconstruir la API para que tome el esquema nuevo. No hay migración
nueva: la revisión sigue en `4d2a7c9e1b30`.

    docker compose -p fintrack5_test --env-file .env.test -f compose.yaml -f compose.test.yaml up -d --build api
    docker exec -e PYTHONPATH=/app fintrack5-test-api alembic current

Datos de demostración (detalle en `datos_demo.md`):

    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m scripts.datos_demostracion_b01 --apply
    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m scripts.datos_visualizacion_a15 --apply
    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m scripts.datos_visualizacion_a15 --check

Dashboard. **`npm install` es necesario** porque se agregó `recharts`:

    cd dashboard
    npm install
    npm run dev                                      (abrir http://localhost:5173)

## 3. Cómo se entra a las gráficas

1. Iniciar sesión con el login de la actividad 1.
2. En el menú: **Gráficas → Por cuenta** o **Gráficas → Empresa**.
3. Elegir el periodo y pulsar **Consultar**. **Actualizar** vuelve a pedir
   los datos (útil para G10).

Usuarios para la demostración (contraseña: la constante ficticia
`CONTRASENA_PRUEBAS` de `scripts/setup_pruebas.py`):

| Usuario | Empresa | Rol | Para qué |
|---|---|---|---|
| `demo_b01@test.local` | FinTrack-5 Demo B01 | ADMINISTRADOR | Datos de control, periodo 2026-10-26 a 2026-10-30 (G01–G04, G06, G10) |
| `demo_graficas@test.local` | Comercializadora Demo Gráficas | ADMINISTRADOR | Datos de visualización, noviembre de 2026 (G05) |
| `consulta_graficas@test.local` | Comercializadora Demo Gráficas | CONSULTA | G07: ve las gráficas y no puede registrar movimientos |

## 4. Recorrido de las comprobaciones (G01–G10)

Las evidencias van en `evidencias/unidad3_actividad15/` (ya hay una versión
tomada el 30 de noviembre; repetirlas en el entorno del equipo).

1. **G01.** `demo_b01`, Por cuenta, periodo 26–30 oct, Banco B01: la
   línea termina en 1,800.00.
2. **G02.** Caja B01: termina en −200.00, punto rojo y «▼ Termina en
   rojo».
3. **G03.** Ahorro B01: cinco días en cero y el aviso de que no tuvo
   movimientos.
4. **G04.** Empresa: la línea termina en 1,600.00 y dice «✓ Coinciden» con
   `generalBalance`.
5. **G05.** `demo_graficas`, Empresa: noviembre completo y después del 10 al
   20 de noviembre. Cambian la consulta, el subtítulo, los indicadores y la
   gráfica.
6. **G06.** Por cuenta, comparación: la suma de cierres es igual al cierre
   general.
7. **G07.** `consulta_graficas`: ve Gráficas. En GraphiQL,
   `createTransaction` responde «El rol no tiene el permiso
   transactions.write».
8. **G08.** En GraphiQL, `SerieDeEmpresa` sin encabezado: «Usuario no
   autenticado». Con un token alterado: «Token inválido o expirado».
9. **G09.** Con el token de `demo_b01`, `SerieDeCuenta` con el id de una
   cuenta de la otra empresa: «La cuenta no existe», sin nombre ni
   importes.
10. **G10.** Con `demo_b01` en Empresa (26–30 oct):
    - registrar en GraphiQL un ingreso de 250.00 en Caja B01 el 30 de
      octubre (`NuevoMovimiento`);
    - pulsar **Actualizar**: aparece la barra del 30 y el saldo final pasa a
      1,850.00;
    - dar de baja el movimiento con `BajaDeMovimiento`.

Operaciones para GraphiQL: `operativas_actividad15.graphql` y
`variables_actividad15/`.

## 5. Pruebas automatizadas

Backend (solo contra `fintrack5_test`, con las guardas de siempre):

    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m unittest tests.test_actividad15 -v

`tests/test_actividad15.py` tiene 13 casos:

- automatiza **G01, G04, G06 y G09**, que son los obligatorios;
- cubre también G02, G03, G05, G07, G08 y G10, la exclusión de un
  movimiento inactivo, el periodo invertido o mayor a 366 días y las reglas
  de `construir_puntos` (prueba unitaria);
- usa los datos de control exactos de la sección 5.1 en una empresa propia,
  y la borra al terminar.

Frontend (`dashboard/`):

    npm run lint
    npm run typecheck
    npm test
    npm run build

`tests/charts.test.tsx` comprueba:

- el menú según los permisos;
- G01–G06 y G09 en pantalla;
- la suma en centavos y el orden estable de las cuentas.

## 6. Fuera de alcance (según el enunciado)

- No hay otro backend, otra base ni un API REST: las gráficas usan GraphQL.
- No hay tabla de balances diarios: la serie se agrupa al consultar.
- No se guardan imágenes de gráficas como datos.
- No se cambió la matriz de roles.

### Estado posterior a grabación (2 de diciembre de 2026)

- **Backend:** 13/13 pruebas `test_actividad15` aprobadas (G01–G10 + días sin movimientos + período inválido + reglas de construir_puntos).
- **Frontend:** 171/171 pruebas `vitest` aprobadas; `npm run lint` 0 advertencias/errores; `npm run typecheck` sin errores; `npm run build` correcto.
- **Datos de control B01:** empresa `FinTrack-5 Demo B01` (`tax_id=B01-DEMO-2026`) con 3 cuentas, movimientos del 26-30 oct, saldo final $1,800.00, cuenta Caja en rojo $-200.00. Datos consistentes con `generalBalance`.
- **Datos de visualización A15:** empresa `Comercializadora Demo Gráficas` (`tax_id=A15-DEMO-2026`) con 4 cuentas, 6 conceptos, 53 movimientos (1 inactivo dado de baja), periodo 1-30 nov. Todos los indicadores verificados (`--check` pasa).
- **Integridad financiera:** matemáticamente verificada (`Opening 1000 + Income 3500 - Expense 2900 = Profit 600 + Opening 1000 = Closing 1600`). Cuentas en rojo correctas (`isInRed = false` global a pesar de 1 cuenta individual negativa).
- **Autenticación:** 3 cuentas de demostración válidas (`demo_b01`, `demo_graficas`, `consulta_graficas`) con contraseña `CONTRASENA_PRUEBAS`. JWT con vigencia 30 min, claims `companyUserId` y `companyId`. Separación multiempresa operativa.
- **Dashboard:** build Vite exitoso, proxy `/graphql → http://127.0.0.1:8001` configurado, navegación a `#/graficas/cuenta` y `#/graficas/empresa` funcional.
- **Cambios administrativos:** se añadió usuario `david@gmail.com` (CONTADOR en empresa Gráficas) y rol `CAPTURISTA` a `consulta_graficas@test.local` durante el período de grabación. Todos los datos financieros y de gráficas se conservan intactos.

## 6. Fuera de alcance (según el enunciado)

- No hay otro backend, otra base ni un API REST: las gráficas usan GraphQL.
- No hay tabla de balances diarios: la serie se agrupa al consultar.
- No se guardan imágenes de gráficas como datos.
- No se cambió la matriz de roles.

### Estado posterior a grabación (2 de diciembre de 2026)

- **Backend:** 13/13 pruebas `test_actividad15` aprobadas (G01–G10 + días sin movimientos + período inválido + reglas de construir_puntos).
- **Frontend:** 171/171 pruebas `vitest` aprobadas; `npm run lint` 0 advertencias/errores; `npm run typecheck` sin errores; `npm run build` correcto.
- **Datos de control B01:** empresa `FinTrack-5 Demo B01` (`tax_id=B01-DEMO-2026`) con 3 cuentas, movimientos del 26-30 oct, saldo final $1,800.00, cuenta Caja en rojo $-200.00. Datos consistentes con `generalBalance`.
- **Datos de visualización A15:** empresa `Comercializadora Demo Gráficas` (`tax_id=A15-DEMO-2026`) con 4 cuentas, 6 conceptos, 53 movimientos (1 inactivo dado de baja), periodo 1-30 nov. Todos los indicadores verificados (`--check` pasa).
- **Integridad financiera:** matemáticamente verificada (`Opening 1000 + Income 3500 - Expense 2900 = Profit 600 + Opening 1000 = Closing 1600`). Cuentas en rojo correctas (`isInRed = false` global a pesar de 1 cuenta individual negativa).
- **Autenticación:** 3 cuentas de demostración válidas (`demo_b01`, `demo_graficas`, `consulta_graficas`) con contraseña `CONTRASENA_PRUEBAS`. JWT con vigencia 30 min, claims `companyUserId` y `companyId`. Separación multiempresa operativa.
- **Dashboard:** build Vite exitoso, proxy `/graphql → http://127.0.0.1:8001` configurado, navegación a `#/graficas/cuenta` y `#/graficas/empresa` funcional.
- **Cambios administrativos:** se añadió usuario `david@gmail.com` (CONTADOR en empresa Gráficas) y rol `CAPTURISTA` a `consulta_graficas@test.local` durante el período de grabación. Todos los datos financieros y de gráficas se conservan intactos.