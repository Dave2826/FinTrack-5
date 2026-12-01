# Evidencias · Unidad III, Actividad 4 (Actividad #15): visualización gráfica

Una evidencia por caso de la sección 7 del enunciado (G01 a G10), con una
frase que explica qué se comprobó. Las capturas están en `capturas/` y las
respuestas del API en `api/`.

> **Entorno de las capturas.** Se tomaron el 30 de noviembre de 2026 con el
> código de este repositorio (API FastAPI + Strawberry, PostgreSQL 16 y el
> dashboard con Vite), sobre una base `fintrack5_test` cargada con
> `scripts/datos_demostracion_b01.py` y `scripts/datos_visualizacion_a15.py`.
> Antes de la exposición, conviene repetirlas en el entorno Docker del equipo
> con el recorrido de `docs/unidad3_actividad15/README.md`. Ninguna captura
> muestra tokens: en GraphiQL hay que recortar el encabezado `Authorization`.

## Datos de control (26 al 30 de octubre, empresa FinTrack-5 Demo B01)

### G01 · Banco del 26 al 30: la línea termina en 1,800.00

![G01](capturas/G01_banco_1800.png)

La línea de Banco B01 parte de 1,000.00 (ingreso del 25 de octubre), sube a
4,000.00 con el ingreso del 26 y baja a 1,800.00 con el egreso del 28. El
último punto es igual al `closingBalance` de `accountBalance` (1,800.00).
Automatizada en `tests/test_actividad15.py::test_01_g01_banco_termina_en_1800`.

### G02 · Caja del 26 al 30: termina en −200.00 y se marca en rojo

![G02](capturas/G02_caja_menos_200_en_rojo.png)

Caja B01 cruza el cero el 29 de octubre: el punto negativo se dibuja en rojo,
el tooltip dice «(en rojo)» y la línea de comprobación dice «▼ Termina en
rojo». También se prueba en `test_02_g02_caja_termina_en_rojo`.

### G03 · Ahorro sin movimientos

![G03](capturas/G03_ahorro_sin_movimientos.png)

Los cinco días aparecen con 0.00 y la pantalla muestra el estado vacío: «La
cuenta no tuvo movimientos en este periodo… el saldo se conserva en $0.00».
Probado en `test_03_g03_ahorro_sin_movimientos`.

### G04 · Empresa completa: la línea global termina en 1,600.00

![G04](capturas/G04_empresa_1600.png)

La serie de la empresa empieza en 1,000.00 (`generalBalance.openingBalance`)
y termina en 1,600.00; la pantalla compara el último punto con
`generalBalance.closingBalance` y muestra «✓ Coinciden». Los indicadores de la
actividad 1 están arriba de la gráfica con los mismos números.
Automatizada en `test_04_g04_empresa_termina_en_1600` con la tabla exacta del
enunciado.

### G06 · Comparar cuentas: la suma de cierres coincide con el cierre general

![G06](capturas/G06_suma_de_cierres.png)

1,800.00 + (−200.00) + 0.00 = 1,600.00, igual a `generalBalance.closingBalance`.
La suma se hace en centavos (`BigInt`), sin punto flotante. Caja aparece a
la izquierda del cero, en rojo y con «▼ … (en rojo)» en su nombre.
Automatizada en `test_06_g06_suma_de_cierres_igual_al_cierre_general`.

### G10 · Nuevo movimiento válido: al actualizar, la barra y el saldo cambian

Antes:

![G10 antes](capturas/G10a_antes_del_movimiento.png)

Después de registrar un ingreso de 250.00 en Caja B01 el 30 de octubre
(`api/G10_mutacion.json`) y pulsar **Actualizar**:

![G10 después](capturas/G10b_despues_del_movimiento.png)

Aparece la barra de ingreso del 30 de octubre y el saldo final pasa de
1,600.00 a 1,850.00; el último punto sigue coincidiendo con `generalBalance`.
Después se dio de baja el movimiento (`api/G10_baja_logica.json`) para dejar
los datos de control como estaban. Automatizada en
`test_10_g10_nuevo_movimiento_cambia_barra_y_saldo`.

## Datos de visualización (1 al 30 de noviembre, Comercializadora Demo Gráficas)

### G05 · Cambiar el periodo

![Noviembre completo](capturas/V01_empresa_noviembre.png)

![Del 10 al 20 de noviembre](capturas/G05_periodo_10_al_20_nov.png)

Al pasar del 1–30 al 10–20 de noviembre cambian la consulta (otras
variables), el periodo del subtítulo, los indicadores y la gráfica: el saldo
inicial pasa de 31,100.00 a 44,661.94 (el saldo al cierre del 9 de noviembre,
igual al punto del día 9 en la serie de noviembre completo) y el final, de
74,745.60 a 66,444.95. El periodo es
compartido con el dashboard financiero. Probado en
`test_05_g05_otro_periodo_cambia_la_serie` y en `dashboard/tests/charts.test.tsx`.

### G07 · Rol Consulta: ve las gráficas y no puede escribir movimientos

![G07](capturas/G07_consulta_ve_graficas.png)

`consulta_graficas@test.local` (rol CONSULTA) ve el grupo Gráficas y los
mismos números. Si intenta `createTransaction`, el API responde «El rol no
tiene el permiso transactions.write» (`api/G07_G08_G09_respuestas_api.json`).
Probado en `test_07_g07_consulta_lee_las_graficas_y_no_escribe`.

### G08 · Sin token o con token inválido no se muestran datos

Respuestas del API en `api/G07_G08_G09_respuestas_api.json`:

```json
"G08_sin_token":      {"data": null, "errors": [{"message": "Usuario no autenticado"}]}
"G08_token_invalido": {"data": null, "errors": [{"message": "Token inválido o expirado"}]}
```

En el dashboard, un token rechazado cierra la sesión y vuelve al login sin
dejar la gráfica a medias. Probado en `test_08_g08_sin_token_o_token_invalido`.

### G09 · Cuenta de otra empresa: se rechaza sin revelar información

```json
"G09_admin_b01_pide_cuenta_de_otra_empresa": {"data": null, "errors": [{"message": "La cuenta no existe"}]}
"G09_cuenta_inexistente_misma_respuesta":    {"data": null, "errors": [{"message": "La cuenta no existe"}]}
```

El administrador de B01 pidió la serie de *Banco Operativo* (de otra
empresa). La respuesta es idéntica a la de una cuenta inexistente: no
revela el nombre ni los importes. Automatizada en
`test_09_g09_cuenta_de_otra_empresa_se_rechaza`.

### Gráficas del conjunto de visualización

| Captura | Qué muestra |
|---|---|
| ![](capturas/V02_grafica_empresa_noviembre.png) | Empresa, 1–30 nov: saldo general de 31,100.00 a 74,745.60 |
| ![](capturas/V03_banco_operativo.png) | Banco Operativo: renta el 2 y nóminas el 13 y el 27 |
| ![](capturas/V04_tarjeta_en_rojo.png) | Tarjeta Empresarial: solo egresos, termina en −22,649.69 |
| ![](capturas/V05_ahorro_subperiodo_sin_movimientos.png) | Ahorro Reserva: sin movimientos del 8 al 22 de noviembre |
| ![](capturas/V06_comparacion_cuentas.png) | Comparación: Tarjeta en rojo; suma de cierres = 74,745.60 |

## Validación automatizada

| Comando | Resultado |
|---|---|
| `python -m unittest tests.test_actividad15 -v` | 13 pruebas, OK (G01–G10, inactivos, periodo inválido) |
| `python -m unittest tests.test_balances tests.test_actividad13` | 30 pruebas, OK (sin regresiones) |
| `npm run lint` | 0 advertencias, 0 errores |
| `npm run typecheck` | sin errores |
| `npm test` | 17 archivos, 171 pruebas, OK (incluye `tests/charts.test.tsx`) |
| `npm run build` | compilación correcta |

Salidas completas en `api/pruebas_backend_actividad15.txt` y
`api/validacion_dashboard.txt`.
