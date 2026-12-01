# Guion de exposición · miércoles 2 de diciembre (8 min + 2 de preguntas)

Antes de entrar:

- API, base y dashboard levantados con la versión subida el martes;
- datos B01 y A15 cargados (`--check` en verde);
- tres pestañas abiertas:
  - `demo_b01` en Gráficas → Empresa, periodo 26–30 oct;
  - `demo_graficas` en Gráficas → Por cuenta, noviembre;
  - GraphiQL con `operaciones_actividad15.graphql`;
- capturas de `evidencias/unidad3_actividad15/capturas/` a la mano por si
  falla la red.

Los nombres de quién presenta cada parte son una sugerencia: ajústenlos a lo
que hizo cada quien.

## 1 minuto · Arquitectura y estado (integrante 1)

- «FinTrack-5 es el Sistema General de Ingresos: una sola aplicación con
  login JWT, dashboard financiero, dashboard administrativo y, desde esta
  semana, Gráficas.»
- Flujo:

  ```
  Dashboard → GraphQL / Strawberry → reglas, permisos y balances → SQLAlchemy → PostgreSQL
  ```

- «Agregamos dos consultas: `accountFinancialSeries` y
  `companyFinancialSeries`. Recharts solo dibuja; el backend calcula cada
  punto con Decimal.»

## 5 minutos · Demostración en vivo

1. **Gráfica por cuenta (integrante 2, 2 min).**
   - En `demo_graficas`, noviembre, eligen Banco Operativo: barras de
     ingresos y egresos y la línea del saldo.
   - Señalan la renta del 2 y las nóminas del 13 y del 27.
   - Cambian a Tarjeta Empresarial: solo egresos, termina en rojo, con punto
     rojo y «▼ Termina en rojo».
   - Cambian a Ahorro Reserva: sin barras del 8 al 22, pero la línea sigue
     plana: «un día sin movimientos conserva el saldo».
2. **Comparación de cuentas (integrante 2, 30 s).**
   - Barras horizontales; Tarjeta a la izquierda del cero.
   - «La suma de saldos finales es igual al cierre general: ✓ Coinciden.»
3. **Gráfica de la empresa (integrante 3, 1.5 min).**
   - En `demo_b01`, periodo 26–30 oct: los indicadores y la línea, que
     termina en 1,600.00, igual que `generalBalance`.
   - Cambian el periodo a 26–28: cambian el subtítulo, los indicadores y la
     gráfica (G05).
4. **G10 en vivo (integrante 3, 1 min).**
   - En GraphiQL, `NuevoMovimiento`: 250.00 en Caja B01 el 30 de octubre.
   - Vuelven al dashboard y pulsan **Actualizar**: aparece la barra del 30 y
     el cierre sube a 1,850.00.
   - Lo dan de baja con `BajaDeMovimiento`.

## 2 minutos · Validación, problemas y pendientes (todos)

- **Pruebas.**
  - 13 pruebas del backend: G01, G04, G06 y G09 automatizados, más G02,
    G03, G05, G07, G08, G10, el movimiento inactivo y el periodo inválido.
  - 171 pruebas del dashboard.
- **Seguridad, en un minuto de GraphiQL.**
  - Sin token: «Usuario no autenticado».
  - Cuenta de otra empresa: «La cuenta no existe», el mismo mensaje que una
    inexistente.
- **Problemas resueltos.**
  - Días sin movimientos: el servicio rellena con cero y conserva el saldo.
  - Precisión: la suma de cierres en pantalla se hace en centavos, no con
    `float`.
  - El periodo se comparte entre el dashboard y las gráficas.
- **Pendiente o limitación.**
  - La serie se agrupa por día UTC.
  - Para periodos de un año convendría agrupar por semana o por mes (hoy el
    límite es de 366 puntos).

## Preguntas que todos deben poder contestar

- **¿De dónde sale un punto?** De `GROUP BY` del día de `transactionDate`,
  en `list_daily_movement_rows`. Solo cuenta movimientos activos de la
  empresa del token.
- **¿Por qué el último saldo coincide con el balance?**
  - Porque la serie parte del mismo `openingBalance` que calcula el balance
    y suma el neto de cada día.
  - Además, el servicio verifica el último punto contra `closingBalance`
    antes de responder.
- **¿Qué pasa con un día sin movimientos?** Aparece con 0.00 de ingresos y
  egresos, y el saldo del día anterior.
- **¿Cómo se impide leer otra empresa?**
  - La empresa sale del token; `companyFinancialSeries` ni siquiera recibe
    `companyId`.
  - Una cuenta ajena responde igual que una inexistente.
- **¿Qué hizo cada integrante?** Ver la sección 8.6 del reporte.
