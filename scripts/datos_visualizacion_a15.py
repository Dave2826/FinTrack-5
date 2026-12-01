"""Conjunto de visualización de la Unidad III, Actividad 15 (gráficas).

Construye una empresa ficticia con cuatro cuentas, seis conceptos y los
movimientos del 1 al 30 de noviembre de 2026, más movimientos previos en la
última semana de octubre y un movimiento inactivo. Los importes salen de un
generador con semilla fija: cada ejecución produce exactamente los mismos
datos, y los resultados esperados se calculan sin tocar la base.

Reglas que el conjunto cumple (se verifican con ``--plan``):

- periodo principal de 30 días consecutivos (2026-11-01 a 2026-11-30);
- 4 cuentas activas y 6 conceptos (3 de ingreso y 3 de egreso);
- más de 40 movimientos activos en el periodo, en más de 20 días distintos;
- al menos 5 movimientos anteriores al periodo y 1 movimiento inactivo;
- días con ingreso y egreso a la vez, y los cinco domingos sin movimientos;
- la cuenta Tarjeta Empresarial termina en rojo y el saldo general en verde;
- Ahorro Reserva no tiene movimientos del 8 al 22 de noviembre;
- importes de distintos tamaños, Decimal con dos decimales.

Reglas de seguridad (las mismas del conjunto B01):

- Solo opera sobre la base ``fintrack5_test`` y el host ``postgres``.
- Solo crea, verifica o borra la empresa ``A15-DEMO-2026`` y sus dos
  usuarios ficticios. No toca ninguna otra empresa.
- La contraseña de los usuarios es la constante ficticia de
  ``scripts/setup_pruebas.py``; nunca se imprime.

Uso dentro del contenedor de pruebas (desde /app):

    python -m scripts.datos_visualizacion_a15 --plan        # sin base de datos
    python -m scripts.datos_visualizacion_a15 --apply       # crea el conjunto
    python -m scripts.datos_visualizacion_a15 --check       # verifica (default)
    python -m scripts.datos_visualizacion_a15 --restaurar   # borra y vuelve a crear
    python -m scripts.datos_visualizacion_a15 --cleanup     # borra el conjunto
"""

import argparse
import json
import os
import random
import sys
from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from decimal import Decimal


SEMILLA = 20261201
DESDE = date(2026, 11, 1)
HASTA = date(2026, 11, 30)

DB_ESPERADA = "fintrack5_test"
HOST_ESPERADO = "postgres"

EMPRESA_TAX_ID = "A15-DEMO-2026"
EMPRESA_NOMBRE = "Comercializadora Demo Gráficas"
EMPRESA_EMAIL = "demo.graficas@fintrack.local"

USUARIO_ADMIN = ("Admin Demo Gráficas", "demo_graficas@test.local")
USUARIO_CONSULTA = ("Consulta Demo Gráficas", "consulta_graficas@test.local")

BANCO = "Banco Operativo"
CAJA = "Caja Chica"
AHORRO = "Ahorro Reserva"
TARJETA = "Tarjeta Empresarial"

# Nombre -> (tipo de cuenta, banco)
CUENTAS = {
    BANCO: ("DEBIT", "Banco Ficticio del Norte"),
    CAJA: ("CASH", None),
    AHORRO: ("SAVINGS", "Banco Ficticio del Norte"),
    TARJETA: ("CREDIT", "Banco Ficticio del Norte"),
}

VENTAS = "Ventas de mostrador"
SERVICIOS = "Servicios de consultoría"
INTERESES = "Intereses bancarios"
RENTA = "Renta del local"
NOMINA = "Nómina"
PROVEEDORES = "Pago a proveedores"

CONCEPTOS = {
    VENTAS: "INCOME",
    SERVICIOS: "INCOME",
    INTERESES: "INCOME",
    RENTA: "EXPENSE",
    NOMINA: "EXPENSE",
    PROVEEDORES: "EXPENSE",
}

# Rango de importes (pesos) por pareja cuenta-concepto. Un rango con el
# mismo mínimo y máximo es un importe fijo.
RANGOS = {
    (BANCO, VENTAS): ("4000", "15000"),
    (BANCO, SERVICIOS): ("6000", "20000"),
    (BANCO, RENTA): ("18000", "18000"),
    (BANCO, NOMINA): ("22000", "26000"),
    (BANCO, PROVEEDORES): ("2500", "9000"),
    (CAJA, VENTAS): ("300", "2500"),
    (CAJA, PROVEEDORES): ("150", "1200"),
    (AHORRO, SERVICIOS): ("3000", "8000"),
    (AHORRO, INTERESES): ("80", "450"),
    (TARJETA, PROVEEDORES): ("800", "4500"),
}

# Calendario del periodo: día de noviembre -> movimientos (cuenta, concepto).
# Los domingos (1, 8, 15, 22 y 29) quedan sin movimientos. Ahorro solo se
# mueve del 1 al 7 y del 23 al 30.
CALENDARIO = {
    2: [(BANCO, RENTA), (BANCO, VENTAS)],
    3: [(CAJA, VENTAS), (TARJETA, PROVEEDORES)],
    4: [(BANCO, SERVICIOS)],
    5: [(AHORRO, INTERESES), (CAJA, PROVEEDORES)],
    6: [(BANCO, VENTAS), (TARJETA, PROVEEDORES)],
    7: [(AHORRO, SERVICIOS), (CAJA, VENTAS)],
    9: [(BANCO, VENTAS), (BANCO, PROVEEDORES)],
    10: [(CAJA, VENTAS)],
    11: [(TARJETA, PROVEEDORES), (BANCO, SERVICIOS)],
    12: [(CAJA, PROVEEDORES)],
    13: [(BANCO, NOMINA), (BANCO, VENTAS)],
    14: [(CAJA, VENTAS), (TARJETA, PROVEEDORES)],
    16: [(BANCO, VENTAS)],
    17: [(BANCO, PROVEEDORES), (CAJA, VENTAS)],
    18: [(TARJETA, PROVEEDORES)],
    19: [(BANCO, SERVICIOS), (CAJA, PROVEEDORES)],
    20: [(BANCO, VENTAS), (TARJETA, PROVEEDORES)],
    21: [(CAJA, VENTAS)],
    23: [(AHORRO, INTERESES), (BANCO, VENTAS)],
    24: [(BANCO, PROVEEDORES), (CAJA, VENTAS)],
    25: [(TARJETA, PROVEEDORES), (BANCO, SERVICIOS)],
    26: [(CAJA, PROVEEDORES), (AHORRO, SERVICIOS)],
    27: [(BANCO, NOMINA), (BANCO, VENTAS), (CAJA, VENTAS)],
    28: [(TARJETA, PROVEEDORES)],
    30: [
        (AHORRO, INTERESES),
        (BANCO, VENTAS),
        (TARJETA, PROVEEDORES),
        (CAJA, PROVEEDORES),
    ],
}

# Movimientos anteriores al periodo: alimentan el saldo inicial.
PREVIOS = [
    (date(2026, 10, 26), BANCO, VENTAS, "25000.00"),
    (date(2026, 10, 27), CAJA, VENTAS, "1500.00"),
    (date(2026, 10, 28), AHORRO, SERVICIOS, "10000.00"),
    (date(2026, 10, 29), TARJETA, PROVEEDORES, "2000.00"),
    (date(2026, 10, 30), BANCO, PROVEEDORES, "3000.00"),
    (date(2026, 10, 31), CAJA, PROVEEDORES, "400.00"),
]

# Movimiento que se crea y después se elimina (baja lógica). No debe
# aparecer en ningún balance ni en ninguna gráfica.
INACTIVO = (date(2026, 11, 16), BANCO, VENTAS, "9999.99")

CENTAVO = Decimal("0.01")


@dataclass(frozen=True)
class Movimiento:
    marcador: str
    fecha: datetime
    cuenta: str
    concepto: str
    tipo: str
    monto: Decimal
    activo: bool = True


def generar_movimientos() -> list[Movimiento]:
    """Lista completa y determinista de movimientos del conjunto."""

    rng = random.Random(SEMILLA)
    movimientos: list[Movimiento] = []

    for numero, (dia, cuenta, concepto, monto) in enumerate(PREVIOS, 1):
        movimientos.append(
            Movimiento(
                marcador=f"A15 previo {numero:02d}",
                fecha=datetime.combine(dia, datetime.min.time()).replace(
                    hour=12
                ),
                cuenta=cuenta,
                concepto=concepto,
                tipo=CONCEPTOS[concepto],
                monto=Decimal(monto),
            )
        )

    numero = 0
    for dia in sorted(CALENDARIO):
        for cuenta, concepto in CALENDARIO[dia]:
            numero += 1
            minimo, maximo = RANGOS[(cuenta, concepto)]
            centavos = rng.randint(
                int(Decimal(minimo) * 100),
                int(Decimal(maximo) * 100),
            )
            hora = rng.randint(9, 18)
            movimientos.append(
                Movimiento(
                    marcador=f"A15 noviembre {numero:02d}",
                    fecha=datetime(2026, 11, dia, hora, 0, 0),
                    cuenta=cuenta,
                    concepto=concepto,
                    tipo=CONCEPTOS[concepto],
                    monto=(Decimal(centavos) / 100).quantize(CENTAVO),
                )
            )

    dia, cuenta, concepto, monto = INACTIVO
    movimientos.append(
        Movimiento(
            marcador="A15 inactivo",
            fecha=datetime.combine(dia, datetime.min.time()).replace(hour=12),
            cuenta=cuenta,
            concepto=concepto,
            tipo=CONCEPTOS[concepto],
            monto=Decimal(monto),
            activo=False,
        )
    )

    return movimientos


def calcular_esperado(movimientos: list[Movimiento]) -> dict:
    """Resultados esperados, calculados en Python sin usar la base."""

    cero = Decimal("0.00")
    cuentas = {
        nombre: {
            "openingBalance": cero,
            "totalIncome": cero,
            "totalExpense": cero,
        }
        for nombre in CUENTAS
    }
    por_dia = defaultdict(lambda: [cero, cero])

    for m in movimientos:
        if not m.activo:
            continue
        signo = 1 if m.tipo == "INCOME" else -1
        if m.fecha.date() < DESDE:
            cuentas[m.cuenta]["openingBalance"] += signo * m.monto
        else:
            clave = "totalIncome" if m.tipo == "INCOME" else "totalExpense"
            cuentas[m.cuenta][clave] += m.monto
            por_dia[m.fecha.date()][0 if m.tipo == "INCOME" else 1] += m.monto

    for datos in cuentas.values():
        datos["profit"] = datos["totalIncome"] - datos["totalExpense"]
        datos["closingBalance"] = datos["openingBalance"] + datos["profit"]
        datos["isInRed"] = datos["closingBalance"] < 0

    general = {
        campo: sum((c[campo] for c in cuentas.values()), cero)
        for campo in (
            "openingBalance",
            "totalIncome",
            "totalExpense",
            "profit",
            "closingBalance",
        )
    }
    general["accountsInRed"] = sum(1 for c in cuentas.values() if c["isInRed"])
    general["isInRed"] = general["closingBalance"] < 0

    puntos = []
    saldo = general["openingBalance"]
    dia = DESDE
    while dia <= HASTA:
        ingresos, egresos = por_dia.get(dia, (cero, cero))
        saldo += ingresos - egresos
        puntos.append(
            {
                "date": dia.isoformat(),
                "totalIncome": ingresos,
                "totalExpense": egresos,
                "net": ingresos - egresos,
                "balance": saldo,
            }
        )
        dia += timedelta(days=1)

    return {"cuentas": cuentas, "general": general, "puntos": puntos}


def verificar_reglas(movimientos: list[Movimiento], esperado: dict) -> list[str]:
    """Comprueba las condiciones mínimas de la sección 5.2 del enunciado."""

    activos = [m for m in movimientos if m.activo]
    en_periodo = [m for m in activos if DESDE <= m.fecha.date() <= HASTA]
    previos = [m for m in activos if m.fecha.date() < DESDE]
    dias = {m.fecha.date() for m in en_periodo}
    dias_mixtos = {
        d for d in dias
        if {m.tipo for m in en_periodo if m.fecha.date() == d}
        == {"INCOME", "EXPENSE"}
    }
    total_dias = (HASTA - DESDE).days + 1
    ahorro_hueco = [
        m for m in en_periodo
        if m.cuenta == AHORRO and date(2026, 11, 8) <= m.fecha.date()
        <= date(2026, 11, 22)
    ]
    en_rojo = [n for n, c in esperado["cuentas"].items() if c["isInRed"]]
    conceptos_ingreso = {m.concepto for m in en_periodo if m.tipo == "INCOME"}
    conceptos_egreso = {m.concepto for m in en_periodo if m.tipo == "EXPENSE"}

    reglas = [
        (total_dias >= 30, f"periodo de {total_dias} días"),
        (len(CUENTAS) >= 4, f"{len(CUENTAS)} cuentas"),
        (len(en_periodo) >= 40, f"{len(en_periodo)} movimientos en el periodo"),
        (len(dias) >= 20, f"{len(dias)} días con movimientos"),
        (len(previos) >= 5, f"{len(previos)} movimientos previos"),
        (
            sum(1 for m in movimientos if not m.activo) >= 1,
            "1 movimiento inactivo",
        ),
        (len(dias_mixtos) >= 1, f"{len(dias_mixtos)} días con ingreso y egreso"),
        (total_dias - len(dias) >= 3, f"{total_dias - len(dias)} días vacíos"),
        (len(en_rojo) >= 1, f"cuenta en rojo: {', '.join(en_rojo)}"),
        (
            esperado["general"]["closingBalance"] > 0,
            "saldo general final positivo",
        ),
        (not ahorro_hueco, "Ahorro sin movimientos del 8 al 22"),
        (
            len({m.cuenta for m in en_periodo}) == len(CUENTAS),
            "movimientos en todas las cuentas",
        ),
        (
            len(conceptos_ingreso) >= 2 and len(conceptos_egreso) >= 2,
            f"{len(conceptos_ingreso)} conceptos de ingreso y "
            f"{len(conceptos_egreso)} de egreso usados",
        ),
    ]

    errores = [texto for ok, texto in reglas if not ok]
    if errores:
        raise SystemExit("el conjunto no cumple: " + "; ".join(errores))

    return [texto for _, texto in reglas]


def _texto(valor) -> str:
    if isinstance(valor, Decimal):
        return f"{valor:.2f}"
    return valor


def _a_json(objeto):
    if isinstance(objeto, dict):
        return {k: _a_json(v) for k, v in objeto.items()}
    if isinstance(objeto, list):
        return [_a_json(v) for v in objeto]
    return _texto(objeto)


# ---------------------------------------------------------------------------
# Base de datos
# ---------------------------------------------------------------------------


def _log(mensaje: str) -> None:
    print(f"[a15] {mensaje}", file=sys.stderr, flush=True)


def _abortar(mensaje: str) -> None:
    _log(f"GUARDA: {mensaje}")
    sys.exit(1)


def _verificar_guardas(db) -> None:
    from sqlalchemy import text

    if os.getenv("DB_NAME") != DB_ESPERADA:
        _abortar(f"DB_NAME no es {DB_ESPERADA}")
    if os.getenv("DB_HOST") != HOST_ESPERADO:
        _abortar(f"DB_HOST no es {HOST_ESPERADO}")
    if db.execute(text("SELECT current_database()")).scalar() != DB_ESPERADA:
        _abortar(f"current_database() no es {DB_ESPERADA}")


def _buscar_empresa(db):
    from models.company import Company

    return db.query(Company).filter(Company.tax_id == EMPRESA_TAX_ID).first()


def _crear_usuario(db, nombre: str, email: str):
    from models.user import User
    from repositories.user_repository import create_user, get_user_by_email
    from scripts.setup_pruebas import CONTRASENA_PRUEBAS
    from security.password import hash_password

    if get_user_by_email(db, email) is not None:
        _abortar(
            f"el correo {email} ya existe; use --cleanup o --restaurar"
        )
    return create_user(
        db,
        User(
            name=nombre,
            email=email,
            password_hash=hash_password(CONTRASENA_PRUEBAS),
            email_verified=True,
            is_active=True,
        ),
    )


def _aplicar(db) -> None:
    from models.account import AccountType
    from models.company import Company
    from models.concept import ConceptType
    from models.transaction import TransactionType
    from repositories.company_repository import create_company
    from repositories.role_repository import get_role_by_code
    from services.account_concept_service import assign_concept_to_account
    from services.account_service import create_account_service
    from services.company_user_service import (
        assign_role_service,
        create_company_admin_service,
        create_company_user_service,
    )
    from services.concept_service import create_concept_service
    from services.transaction_service import (
        create_transaction_service,
        delete_transaction_service,
    )

    if _buscar_empresa(db) is not None:
        _abortar(
            "el conjunto A15 ya existe; use --check, o --restaurar para "
            "reconstruirlo"
        )

    rol_consulta = get_role_by_code(db, "CONSULTA")
    if rol_consulta is None or get_role_by_code(db, "ADMINISTRADOR") is None:
        _abortar("faltan los roles oficiales; ejecute setup_pruebas.py")

    movimientos = generar_movimientos()
    esperado = calcular_esperado(movimientos)
    verificar_reglas(movimientos, esperado)

    empresa = create_company(
        db,
        Company(
            name=EMPRESA_NOMBRE,
            legal_name=f"{EMPRESA_NOMBRE} (ficticia)",
            tax_id=EMPRESA_TAX_ID,
            email=EMPRESA_EMAIL,
            phone=None,
            is_active=True,
        ),
    )
    _log(f"empresa creada: id={empresa.id}")

    admin = _crear_usuario(db, *USUARIO_ADMIN)
    membresia = create_company_admin_service(db, 0, empresa.id, admin.id)

    consulta = _crear_usuario(db, *USUARIO_CONSULTA)
    membresia_consulta = create_company_user_service(
        db, membresia.id, empresa.id, consulta.id
    )
    assign_role_service(
        db, membresia.id, membresia_consulta.id, rol_consulta.id
    )
    _log("usuarios creados: ADMINISTRADOR y CONSULTA")

    cuentas = {}
    for nombre, (tipo, banco) in CUENTAS.items():
        cuentas[nombre] = create_account_service(
            db,
            membresia.id,
            empresa.id,
            AccountType[tipo],
            nombre,
            bank_name=banco,
            short_description="Cuenta ficticia del conjunto de gráficas A15",
        )

    conceptos = {
        nombre: create_concept_service(
            db, membresia.id, empresa.id, ConceptType[tipo], nombre
        )
        for nombre, tipo in CONCEPTOS.items()
    }

    parejas = sorted({(m.cuenta, m.concepto) for m in movimientos})
    for cuenta, concepto in parejas:
        assign_concept_to_account(
            db, membresia.id, cuentas[cuenta].id, conceptos[concepto].id
        )
    _log(f"{len(cuentas)} cuentas, {len(conceptos)} conceptos, "
         f"{len(parejas)} relaciones")

    for m in movimientos:
        creado = create_transaction_service(
            db,
            membresia.id,
            cuentas[m.cuenta].id,
            conceptos[m.concepto].id,
            TransactionType[m.tipo],
            m.monto,
            captured_by=admin.id,
            transaction_date=m.fecha,
            short_description=m.marcador,
        )
        if not m.activo:
            delete_transaction_service(db, membresia.id, creado.id)
    _log(f"{len(movimientos)} movimientos creados (1 dado de baja)")

    _verificar(db)


def _verificar(db) -> None:
    from repositories.company_user_repository import (
        get_company_user_by_company_and_user,
    )
    from repositories.user_repository import get_user_by_email
    from services.balance_service import (
        company_financial_series_service,
        general_balance_service,
    )

    empresa = _buscar_empresa(db)
    if empresa is None:
        _abortar("no existe el conjunto A15; ejecute --apply")

    admin = get_user_by_email(db, USUARIO_ADMIN[1])
    membresia = get_company_user_by_company_and_user(db, empresa.id, admin.id)

    esperado = calcular_esperado(generar_movimientos())
    balance = general_balance_service(db, membresia.id, empresa.id, DESDE, HASTA)
    serie = company_financial_series_service(
        db, membresia.id, empresa.id, DESDE, HASTA
    )

    diferencias = []
    for campo, atributo in (
        ("openingBalance", "opening_balance"),
        ("totalIncome", "total_income"),
        ("totalExpense", "total_expense"),
        ("closingBalance", "closing_balance"),
    ):
        if getattr(balance, atributo) != esperado["general"][campo]:
            diferencias.append(f"general.{campo}")

    for cuenta in balance.accounts:
        datos = esperado["cuentas"][cuenta.account_name]
        if cuenta.closing_balance != datos["closingBalance"]:
            diferencias.append(f"{cuenta.account_name}.closingBalance")

    obtenidos = [
        (p.date.isoformat(), p.total_income, p.total_expense, p.balance)
        for p in serie.points
    ]
    calculados = [
        (p["date"], p["totalIncome"], p["totalExpense"], p["balance"])
        for p in esperado["puntos"]
    ]
    if obtenidos != calculados:
        diferencias.append("serie diaria")

    resumen = {
        "empresaId": empresa.id,
        "periodo": f"{DESDE} a {HASTA}",
        "esperado": _a_json(esperado["general"]),
        "coincide": not diferencias,
        "diferencias": diferencias,
    }
    print(json.dumps(resumen, ensure_ascii=False, indent=2))

    if diferencias:
        _abortar("los datos de la base no coinciden con los esperados")


def _limpiar(db) -> None:
    from sqlalchemy import text

    from repositories.user_repository import get_user_by_email

    empresa = _buscar_empresa(db)
    if empresa is not None:
        parametros = {"c": empresa.id}
        for sentencia in (
            "DELETE FROM idempotency_keys WHERE company_id = :c",
            "DELETE FROM transactions WHERE account_id IN "
            "(SELECT id FROM accounts WHERE company_id = :c)",
            "DELETE FROM account_concepts WHERE account_id IN "
            "(SELECT id FROM accounts WHERE company_id = :c)",
            "DELETE FROM accounts WHERE company_id = :c",
            "DELETE FROM concepts WHERE company_id = :c",
            "DELETE FROM company_user_roles WHERE company_user_id IN "
            "(SELECT id FROM company_users WHERE company_id = :c)",
            "DELETE FROM company_users WHERE company_id = :c",
            "DELETE FROM companies WHERE id = :c",
        ):
            db.execute(text(sentencia), parametros)
        _log(f"empresa A15 eliminada: id={empresa.id}")

    for _, email in (USUARIO_ADMIN, USUARIO_CONSULTA):
        usuario = get_user_by_email(db, email)
        if usuario is None:
            continue
        otras = db.execute(
            text("SELECT count(*) FROM company_users WHERE user_id = :u"),
            {"u": usuario.id},
        ).scalar()
        if otras:
            _log(f"{email} conserva membresías ajenas; no se elimina")
            continue
        db.execute(text("DELETE FROM users WHERE id = :u"), {"u": usuario.id})
        _log(f"usuario eliminado: {email}")

    db.commit()


def _imprimir_plan() -> None:
    movimientos = generar_movimientos()
    esperado = calcular_esperado(movimientos)
    reglas = verificar_reglas(movimientos, esperado)

    print(f"# Plan A15 · semilla {SEMILLA} · {DESDE} a {HASTA}\n")
    print("Reglas verificadas:")
    for texto in reglas:
        print(f"- {texto}")

    print("\n## Saldos por cuenta\n")
    print("| Cuenta | Saldo inicial | Ingresos | Egresos | Saldo final | En rojo |")
    print("|---|---:|---:|---:|---:|---|")
    for nombre, c in esperado["cuentas"].items():
        print(
            f"| {nombre} | {_texto(c['openingBalance'])} | "
            f"{_texto(c['totalIncome'])} | {_texto(c['totalExpense'])} | "
            f"{_texto(c['closingBalance'])} | "
            f"{'Sí' if c['isInRed'] else 'No'} |"
        )
    g = esperado["general"]
    print(
        f"| **General** | {_texto(g['openingBalance'])} | "
        f"{_texto(g['totalIncome'])} | {_texto(g['totalExpense'])} | "
        f"{_texto(g['closingBalance'])} | "
        f"{'Sí' if g['isInRed'] else 'No'} |"
    )

    print("\n## Serie diaria general\n")
    print("| Fecha | Ingresos | Egresos | Net | Saldo |")
    print("|---|---:|---:|---:|---:|")
    for p in esperado["puntos"]:
        print(
            f"| {p['date']} | {_texto(p['totalIncome'])} | "
            f"{_texto(p['totalExpense'])} | {_texto(p['net'])} | "
            f"{_texto(p['balance'])} |"
        )

    print("\n## Movimientos\n")
    print("| Marcador | Fecha | Cuenta | Concepto | Tipo | Importe | Activo |")
    print("|---|---|---|---|---|---:|---|")
    for m in movimientos:
        print(
            f"| {m.marcador} | {m.fecha:%Y-%m-%d %H:%M} | {m.cuenta} | "
            f"{m.concepto} | {'Ingreso' if m.tipo == 'INCOME' else 'Egreso'} "
            f"| {_texto(m.monto)} | {'Sí' if m.activo else 'No'} |"
        )


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Conjunto de visualización de la Actividad 15",
    )
    grupo = parser.add_mutually_exclusive_group()
    for opcion, ayuda in (
        ("--plan", "muestra el conjunto y los esperados (no usa la base)"),
        ("--check", "verifica el conjunto en la base (por defecto)"),
        ("--apply", "crea el conjunto"),
        ("--restaurar", "borra el conjunto y lo vuelve a crear"),
        ("--cleanup", "borra únicamente el conjunto A15"),
    ):
        grupo.add_argument(opcion, action="store_true", help=ayuda)
    args = parser.parse_args()

    if args.plan:
        _imprimir_plan()
        return

    from database.connection import SessionLocal

    db = SessionLocal()
    try:
        _verificar_guardas(db)

        if args.cleanup:
            _limpiar(db)
        elif args.restaurar:
            _limpiar(db)
            _aplicar(db)
        elif args.apply:
            _aplicar(db)
        else:
            _verificar(db)
    except SystemExit:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        _log(f"FALLO: {type(exc).__name__}: {exc}")
        sys.exit(1)
    finally:
        db.close()


if __name__ == "__main__":
    main()
