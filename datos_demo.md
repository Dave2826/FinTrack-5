# Datos de demostración · Unidad III, Actividad 4 (Actividad #15)

Hay dos conjuntos, como pide la sección 5 del enunciado: datos de **control**
para comprobar las fórmulas y datos de **visualización** para leer tendencias.
Todos son ficticios y viven solo en la base de pruebas `fintrack5_test`.

## 1. Datos de control (sección 5.1)

### 1.1 En las pruebas automatizadas

`tests/test_actividad15.py` crea en una empresa propia **exactamente** los
movimientos de la tabla del enunciado y la borra al terminar:

| Cuenta | Fecha | Tipo | Importe |
|---|---|---|---:|
| Banco | 25 oct | Ingreso anterior al periodo | 1,000.00 |
| Banco | 26 oct | Ingreso | 3,000.00 |
| Banco | 27 oct | Egreso | 1,200.00 |
| Banco | 28 oct | Egreso | 1,000.00 |
| Caja | 26 oct | Ingreso | 500.00 |
| Caja | 29 oct | Egreso | 700.00 |
| Ahorro | — | Sin movimientos | 0.00 |

Agrega además un ingreso de 999.99 el 27 de octubre que se da de baja, para
comprobar que un movimiento inactivo no participa. La serie global que la
prueba espera, del 26 al 30 de octubre de 2026, es la del enunciado:

| Fecha | Ingresos | Egresos | Net | Saldo acumulado |
|---|---:|---:|---:|---:|
| 26 oct | 3,500.00 | 0.00 | 3,500.00 | 4,500.00 |
| 27 oct | 0.00 | 1,200.00 | −1,200.00 | 3,300.00 |
| 28 oct | 0.00 | 1,000.00 | −1,000.00 | 2,300.00 |
| 29 oct | 0.00 | 700.00 | −700.00 | 1,600.00 |
| 30 oct | 0.00 | 0.00 | 0.00 | 1,600.00 |

Saldo inicial global 1,000.00; saldo final 1,600.00. Banco termina en
1,800.00, Caja en −200.00 y Ahorro en 0.00.

### 1.2 En el dashboard (conjunto B01)

Para la demostración en pantalla se reutiliza el conjunto B01 de la
actividad de balances (`scripts/datos_demostracion_b01.py`, empresa
**FinTrack-5 Demo B01**, usuario `demo_b01@test.local`). Sus cierres son los
mismos del enunciado, pero dos movimientos caen en otra fecha: el ingreso de
Caja es el 27 de octubre y Banco registra un solo egreso de 2,200.00 el 28.
Por eso su tabla equivalente es esta:

| Fecha | Ingresos | Egresos | Net | Saldo acumulado |
|---|---:|---:|---:|---:|
| 26 oct | 3,000.00 | 0.00 | 3,000.00 | 4,000.00 |
| 27 oct | 500.00 | 0.00 | 500.00 | 4,500.00 |
| 28 oct | 0.00 | 2,200.00 | −2,200.00 | 2,300.00 |
| 29 oct | 0.00 | 700.00 | −700.00 | 1,600.00 |
| 30 oct | 0.00 | 0.00 | 0.00 | 1,600.00 |

| Cuenta | Saldo inicial | Ingresos | Egresos | Saldo final | En rojo |
|---|---:|---:|---:|---:|---|
| Banco B01 | 1,000.00 | 3,000.00 | 2,200.00 | 1,800.00 | No |
| Caja B01 | 0.00 | 500.00 | 700.00 | −200.00 | Sí |
| Ahorro B01 | 0.00 | 0.00 | 0.00 | 0.00 | No |
| **General** | 1,000.00 | 3,500.00 | 2,900.00 | 1,600.00 | No |

## 2. Datos de visualización (sección 5.2)

Script: `scripts/datos_visualizacion_a15.py`. Genera los importes con una
**semilla fija (20261201)**: cada ejecución produce los mismos datos. Los
resultados esperados de abajo salen de `--plan`, que calcula todo en Python
sin tocar la base; `--apply` y `--check` comparan la base contra ellos.

- **Empresa ficticia:** Comercializadora Demo Gráficas (`tax_id`
  `A15-DEMO-2026`).
- **Usuarios:** `demo_graficas@test.local` (ADMINISTRADOR, administrador
  principal) y `consulta_graficas@test.local` (CONSULTA). La contraseña es la
  constante ficticia `CONTRASENA_PRUEBAS` de `scripts/setup_pruebas.py`.
- **Cuentas (4):** Banco Operativo (débito), Caja Chica (efectivo), Ahorro
  Reserva (ahorro) y Tarjeta Empresarial (crédito).
- **Conceptos (6):** ingresos *Ventas de mostrador*, *Servicios de
  consultoría* e *Intereses bancarios*; egresos *Renta del local*,
  *Nómina* y *Pago a proveedores*.
- **Periodo principal:** 2026-11-01 a 2026-11-30 (30 días).
- **Rangos de importe:** de 80.00 (intereses) a 26,000.00 (nómina); renta
  fija de 18,000.00. Todos con `Decimal` y dos decimales.
- **Movimientos:** 46 activos dentro del periodo en 25 días distintos, 6
  anteriores al periodo (26 a 31 de octubre) y 1 inactivo (9,999.99 el 16 de
  noviembre, dado de baja). Total en la base: 53.

Condiciones que el script verifica antes de escribir:

- 16 días con ingreso y egreso a la vez;
- 5 días sin movimientos (los domingos 1, 8, 15, 22 y 29);
- **Tarjeta Empresarial termina en rojo** (−22,649.69);
- saldo general final positivo (74,745.60);
- Ahorro Reserva sin movimientos del 8 al 22 de noviembre;
- movimientos en las cuatro cuentas y los seis conceptos en uso.

### 2.1 Resultado esperado por cuenta (1 al 30 de noviembre)

| Cuenta | Saldo inicial | Ingresos | Egresos | Saldo final | En rojo |
|---|---:|---:|---:|---:|---|
| Banco Operativo | 22000.00 | 132443.92 | 90261.12 | 64182.80 | No |
| Caja Chica | 1100.00 | 11196.68 | 3646.82 | 8649.86 | No |
| Ahorro Reserva | 10000.00 | 14562.63 | 0.00 | 24562.63 | No |
| Tarjeta Empresarial | -2000.00 | 0.00 | 20649.69 | -22649.69 | Sí |
| **General** | 31100.00 | 158203.23 | 114557.63 | 74745.60 | No |

### 2.2 Serie diaria general esperada

| Fecha | Ingresos | Egresos | Net | Saldo |
|---|---:|---:|---:|---:|
| 2026-11-01 | 0.00 | 0.00 | 0.00 | 31100.00 |
| 2026-11-02 | 7122.46 | 18000.00 | -10877.54 | 20222.46 |
| 2026-11-03 | 806.35 | 1154.36 | -348.01 | 19874.45 |
| 2026-11-04 | 10814.64 | 0.00 | 10814.64 | 30689.09 |
| 2026-11-05 | 291.20 | 745.20 | -454.00 | 30235.09 |
| 2026-11-06 | 6028.08 | 1661.93 | 4366.15 | 34601.24 |
| 2026-11-07 | 8173.71 | 0.00 | 8173.71 | 42774.95 |
| 2026-11-08 | 0.00 | 0.00 | 0.00 | 42774.95 |
| 2026-11-09 | 9284.64 | 7397.65 | 1886.99 | 44661.94 |
| 2026-11-10 | 1820.27 | 0.00 | 1820.27 | 46482.21 |
| 2026-11-11 | 13645.49 | 1355.17 | 12290.32 | 58772.53 |
| 2026-11-12 | 0.00 | 726.85 | -726.85 | 58045.68 |
| 2026-11-13 | 10533.25 | 25784.60 | -15251.35 | 42794.33 |
| 2026-11-14 | 1411.68 | 2897.39 | -1485.71 | 41308.62 |
| 2026-11-15 | 0.00 | 0.00 | 0.00 | 41308.62 |
| 2026-11-16 | 11144.54 | 0.00 | 11144.54 | 52453.16 |
| 2026-11-17 | 615.48 | 5710.83 | -5095.35 | 47357.81 |
| 2026-11-18 | 0.00 | 3445.66 | -3445.66 | 43912.15 |
| 2026-11-19 | 19259.15 | 1036.12 | 18223.03 | 62135.18 |
| 2026-11-20 | 7788.18 | 3478.41 | 4309.77 | 66444.95 |
| 2026-11-21 | 2022.81 | 0.00 | 2022.81 | 68467.76 |
| 2026-11-22 | 0.00 | 0.00 | 0.00 | 68467.76 |
| 2026-11-23 | 9227.32 | 0.00 | 9227.32 | 77695.08 |
| 2026-11-24 | 1710.37 | 8598.86 | -6888.49 | 70806.59 |
| 2026-11-25 | 10739.46 | 3234.93 | 7504.53 | 78311.12 |
| 2026-11-26 | 7365.00 | 302.02 | 7062.98 | 85374.10 |
| 2026-11-27 | 11599.37 | 24769.18 | -13169.81 | 72204.29 |
| 2026-11-28 | 0.00 | 1339.04 | -1339.04 | 70865.25 |
| 2026-11-29 | 0.00 | 0.00 | 0.00 | 70865.25 |
| 2026-11-30 | 6799.78 | 2919.43 | 3880.35 | 74745.60 |

### 2.3 Lista completa de movimientos

| Marcador | Fecha | Cuenta | Concepto | Tipo | Importe | Activo |
|---|---|---|---|---|---:|---|
| A15 previo 01 | 2026-10-26 12:00 | Banco Operativo | Ventas de mostrador | Ingreso | 25000.00 | Sí |
| A15 previo 02 | 2026-10-27 12:00 | Caja Chica | Ventas de mostrador | Ingreso | 1500.00 | Sí |
| A15 previo 03 | 2026-10-28 12:00 | Ahorro Reserva | Servicios de consultoría | Ingreso | 10000.00 | Sí |
| A15 previo 04 | 2026-10-29 12:00 | Tarjeta Empresarial | Pago a proveedores | Egreso | 2000.00 | Sí |
| A15 previo 05 | 2026-10-30 12:00 | Banco Operativo | Pago a proveedores | Egreso | 3000.00 | Sí |
| A15 previo 06 | 2026-10-31 12:00 | Caja Chica | Pago a proveedores | Egreso | 400.00 | Sí |
| A15 noviembre 01 | 2026-11-02 12:00 | Banco Operativo | Renta del local | Egreso | 18000.00 | Sí |
| A15 noviembre 02 | 2026-11-02 12:00 | Banco Operativo | Ventas de mostrador | Ingreso | 7122.46 | Sí |
| A15 noviembre 03 | 2026-11-03 11:00 | Caja Chica | Ventas de mostrador | Ingreso | 806.35 | Sí |
| A15 noviembre 04 | 2026-11-03 10:00 | Tarjeta Empresarial | Pago a proveedores | Egreso | 1154.36 | Sí |
| A15 noviembre 05 | 2026-11-04 11:00 | Banco Operativo | Servicios de consultoría | Ingreso | 10814.64 | Sí |
| A15 noviembre 06 | 2026-11-05 09:00 | Ahorro Reserva | Intereses bancarios | Ingreso | 291.20 | Sí |
| A15 noviembre 07 | 2026-11-05 11:00 | Caja Chica | Pago a proveedores | Egreso | 745.20 | Sí |
| A15 noviembre 08 | 2026-11-06 13:00 | Banco Operativo | Ventas de mostrador | Ingreso | 6028.08 | Sí |
| A15 noviembre 09 | 2026-11-06 17:00 | Tarjeta Empresarial | Pago a proveedores | Egreso | 1661.93 | Sí |
| A15 noviembre 10 | 2026-11-07 17:00 | Ahorro Reserva | Servicios de consultoría | Ingreso | 6174.73 | Sí |
| A15 noviembre 11 | 2026-11-07 14:00 | Caja Chica | Ventas de mostrador | Ingreso | 1998.98 | Sí |
| A15 noviembre 12 | 2026-11-09 15:00 | Banco Operativo | Ventas de mostrador | Ingreso | 9284.64 | Sí |
| A15 noviembre 13 | 2026-11-09 18:00 | Banco Operativo | Pago a proveedores | Egreso | 7397.65 | Sí |
| A15 noviembre 14 | 2026-11-10 18:00 | Caja Chica | Ventas de mostrador | Ingreso | 1820.27 | Sí |
| A15 noviembre 15 | 2026-11-11 17:00 | Tarjeta Empresarial | Pago a proveedores | Egreso | 1355.17 | Sí |
| A15 noviembre 16 | 2026-11-11 17:00 | Banco Operativo | Servicios de consultoría | Ingreso | 13645.49 | Sí |
| A15 noviembre 17 | 2026-11-12 09:00 | Caja Chica | Pago a proveedores | Egreso | 726.85 | Sí |
| A15 noviembre 18 | 2026-11-13 13:00 | Banco Operativo | Nómina | Egreso | 25784.60 | Sí |
| A15 noviembre 19 | 2026-11-13 11:00 | Banco Operativo | Ventas de mostrador | Ingreso | 10533.25 | Sí |
| A15 noviembre 20 | 2026-11-14 09:00 | Caja Chica | Ventas de mostrador | Ingreso | 1411.68 | Sí |
| A15 noviembre 21 | 2026-11-14 18:00 | Tarjeta Empresarial | Pago a proveedores | Egreso | 2897.39 | Sí |
| A15 noviembre 22 | 2026-11-16 11:00 | Banco Operativo | Ventas de mostrador | Ingreso | 11144.54 | Sí |
| A15 noviembre 23 | 2026-11-17 16:00 | Banco Operativo | Pago a proveedores | Egreso | 5710.83 | Sí |
| A15 noviembre 24 | 2026-11-17 11:00 | Caja Chica | Ventas de mostrador | Ingreso | 615.48 | Sí |
| A15 noviembre 25 | 2026-11-18 15:00 | Tarjeta Empresarial | Pago a proveedores | Egreso | 3445.66 | Sí |
| A15 noviembre 26 | 2026-11-19 14:00 | Banco Operativo | Servicios de consultoría | Ingreso | 19259.15 | Sí |
| A15 noviembre 27 | 2026-11-19 15:00 | Caja Chica | Pago a proveedores | Egreso | 1036.12 | Sí |
| A15 noviembre 28 | 2026-11-20 12:00 | Banco Operativo | Ventas de mostrador | Ingreso | 7788.18 | Sí |
| A15 noviembre 29 | 2026-11-20 11:00 | Tarjeta Empresarial | Pago a proveedores | Egreso | 3478.41 | Sí |
| A15 noviembre 30 | 2026-11-21 13:00 | Caja Chica | Ventas de mostrador | Ingreso | 2022.81 | Sí |
| A15 noviembre 31 | 2026-11-23 15:00 | Ahorro Reserva | Intereses bancarios | Ingreso | 343.85 | Sí |
| A15 noviembre 32 | 2026-11-23 17:00 | Banco Operativo | Ventas de mostrador | Ingreso | 8883.47 | Sí |
| A15 noviembre 33 | 2026-11-24 11:00 | Banco Operativo | Pago a proveedores | Egreso | 8598.86 | Sí |
| A15 noviembre 34 | 2026-11-24 13:00 | Caja Chica | Ventas de mostrador | Ingreso | 1710.37 | Sí |
| A15 noviembre 35 | 2026-11-25 09:00 | Tarjeta Empresarial | Pago a proveedores | Egreso | 3234.93 | Sí |
| A15 noviembre 36 | 2026-11-25 14:00 | Banco Operativo | Servicios de consultoría | Ingreso | 10739.46 | Sí |
| A15 noviembre 37 | 2026-11-26 18:00 | Caja Chica | Pago a proveedores | Egreso | 302.02 | Sí |
| A15 noviembre 38 | 2026-11-26 10:00 | Ahorro Reserva | Servicios de consultoría | Ingreso | 7365.00 | Sí |
| A15 noviembre 39 | 2026-11-27 18:00 | Banco Operativo | Nómina | Egreso | 24769.18 | Sí |
| A15 noviembre 40 | 2026-11-27 17:00 | Banco Operativo | Ventas de mostrador | Ingreso | 10788.63 | Sí |
| A15 noviembre 41 | 2026-11-27 14:00 | Caja Chica | Ventas de mostrador | Ingreso | 810.74 | Sí |
| A15 noviembre 42 | 2026-11-28 14:00 | Tarjeta Empresarial | Pago a proveedores | Egreso | 1339.04 | Sí |
| A15 noviembre 43 | 2026-11-30 18:00 | Ahorro Reserva | Intereses bancarios | Ingreso | 387.85 | Sí |
| A15 noviembre 44 | 2026-11-30 16:00 | Banco Operativo | Ventas de mostrador | Ingreso | 6411.93 | Sí |
| A15 noviembre 45 | 2026-11-30 13:00 | Tarjeta Empresarial | Pago a proveedores | Egreso | 2082.80 | Sí |
| A15 noviembre 46 | 2026-11-30 18:00 | Caja Chica | Pago a proveedores | Egreso | 836.63 | Sí |
| A15 inactivo | 2026-11-16 12:00 | Banco Operativo | Ventas de mostrador | Ingreso | 9999.99 | No |

## 3. Comandos

Dentro del contenedor de pruebas (las guardas exigen `fintrack5_test` y el
host `postgres`). Con el entorno de pruebas del proyecto:

    docker compose -p fintrack5_test --env-file .env.test -f compose.yaml -f compose.test.yaml up -d --build api
    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m scripts.datos_visualizacion_a15 --plan
    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m scripts.datos_visualizacion_a15 --apply
    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m scripts.datos_visualizacion_a15 --check
    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m scripts.datos_demostracion_b01 --apply

Para restaurar el conjunto (por ejemplo, después de la demostración de G10):

    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m scripts.datos_visualizacion_a15 --restaurar

Para borrarlo por completo:

    docker exec -e PYTHONPATH=/app fintrack5-test-api python -m scripts.datos_visualizacion_a15 --cleanup

`--apply` se niega a correr si el conjunto ya existe, para no duplicar
movimientos. `--cleanup` solo borra la empresa `A15-DEMO-2026` y sus dos
usuarios; no toca ninguna otra empresa.
