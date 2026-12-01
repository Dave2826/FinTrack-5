"""Pruebas de las series para gráficas (Unidad III, Actividad 15).

Automatiza los casos G01, G04, G06 y G09 que exige el enunciado y, además,
G02, G03, G07, G08, G10, la exclusión de movimientos inactivos y las reglas
de la serie (un punto por día, orden ascendente, Decimal, net y saldo).

Se ejecutan EXCLUSIVAMENTE contra la base fintrack5_test y la API de
pruebas: reutilizan las guardas de ``tests.test_balances`` (DB_NAME,
DB_HOST, current_database(), revisión de Alembic y API disponible).

Los datos de control son los de la sección 5.1 del enunciado. Se crean en
empresas propias de la suite y se eliminan al terminar. Los valores
esperados se escriben a mano como cadenas, sin usar el servicio que se
está probando.

Uso dentro del contenedor de pruebas:

    docker exec -e PYTHONPATH=/app fintrack5-test-api \\
        python -m unittest tests.test_actividad15 -v
"""

import unittest
from datetime import date, datetime
from decimal import Decimal
from types import SimpleNamespace

from database.connection import SessionLocal
from models.account import AccountType
from models.company import Company
from models.concept import ConceptType
from models.transaction import TransactionType
from repositories.company_repository import create_company
from repositories.role_repository import get_role_by_code
from services.balance_service import construir_puntos
from services.company_user_service import (
    assign_role_service,
    create_company_admin_service,
    create_company_user_service,
)
from services.transaction_service import delete_transaction_service
from tests.test_balances import (
    _asignar,
    _borrar_empresa,
    _crear_concepto,
    _crear_cuenta,
    _crear_usuario,
    _error,
    _firmar,
    _gql,
    _login,
    _movimiento,
    _verificar_guardas,
)


SERIE_CUENTA = """
query SerieCuenta($accountId: ID!, $fromDate: Date!, $toDate: Date!) {
  accountFinancialSeries(
    accountId: $accountId, fromDate: $fromDate, toDate: $toDate
  ) {
    accountId
    accountName
    currency
    fromDate
    toDate
    openingBalance
    closingBalance
    points { date totalIncome totalExpense net balance }
  }
}
"""

SERIE_EMPRESA = """
query SerieEmpresa($fromDate: Date!, $toDate: Date!) {
  companyFinancialSeries(fromDate: $fromDate, toDate: $toDate) {
    companyId
    currency
    fromDate
    toDate
    openingBalance
    closingBalance
    points { date totalIncome totalExpense net balance }
  }
}
"""

BALANCE_CUENTA = """
query SaldoCuenta($accountId: ID!, $fromDate: Date!, $toDate: Date!) {
  accountBalance(accountId: $accountId, fromDate: $fromDate, toDate: $toDate) {
    closingBalance
  }
}
"""

BALANCE_GENERAL = """
query BalanceGeneral($fromDate: Date!, $toDate: Date!) {
  generalBalance(fromDate: $fromDate, toDate: $toDate) {
    openingBalance
    closingBalance
    accounts { accountId accountName closingBalance isInRed }
  }
}
"""

CREAR_MOVIMIENTO = """
mutation CrearMovimiento($input: CreateTransactionInput!) {
  createTransaction(input: $input) { id amount }
}
"""

PERIODO = {"fromDate": "2026-10-26", "toDate": "2026-10-30"}
FECHAS = [
    "2026-10-26",
    "2026-10-27",
    "2026-10-28",
    "2026-10-29",
    "2026-10-30",
]

# Sección 5.1 del enunciado: serie global esperada del 26 al 30 de octubre.
# (fecha, ingresos, egresos, net, saldo acumulado)
ESPERADO_EMPRESA = [
    ("2026-10-26", "3500.00", "0.00", "3500.00", "4500.00"),
    ("2026-10-27", "0.00", "1200.00", "-1200.00", "3300.00"),
    ("2026-10-28", "0.00", "1000.00", "-1000.00", "2300.00"),
    ("2026-10-29", "0.00", "700.00", "-700.00", "1600.00"),
    ("2026-10-30", "0.00", "0.00", "0.00", "1600.00"),
]

ESPERADO_BANCO = [
    ("2026-10-26", "3000.00", "0.00", "3000.00", "4000.00"),
    ("2026-10-27", "0.00", "1200.00", "-1200.00", "2800.00"),
    ("2026-10-28", "0.00", "1000.00", "-1000.00", "1800.00"),
    ("2026-10-29", "0.00", "0.00", "0.00", "1800.00"),
    ("2026-10-30", "0.00", "0.00", "0.00", "1800.00"),
]

ESPERADO_CAJA = [
    ("2026-10-26", "500.00", "0.00", "500.00", "500.00"),
    ("2026-10-27", "0.00", "0.00", "0.00", "500.00"),
    ("2026-10-28", "0.00", "0.00", "0.00", "500.00"),
    ("2026-10-29", "0.00", "700.00", "-700.00", "-200.00"),
    ("2026-10-30", "0.00", "0.00", "0.00", "-200.00"),
]


def _d(valor) -> Decimal:
    return Decimal(str(valor))


def _como_tuplas(puntos: list[dict]) -> list[tuple]:
    """Normaliza los puntos a cadenas con dos decimales para compararlos."""

    return [
        (
            p["date"],
            f"{_d(p['totalIncome']):.2f}",
            f"{_d(p['totalExpense']):.2f}",
            f"{_d(p['net']):.2f}",
            f"{_d(p['balance']):.2f}",
        )
        for p in puntos
    ]


def _crear_empresa(db, marca: str, slug: str):
    company = create_company(
        db,
        Company(
            name=f"Pruebas Graficas A15 {slug} {marca}",
            legal_name=f"Pruebas Graficas A15 {slug} ficticia",
            tax_id=f"TEST-A15-{marca}-{slug}"[:50],
            email=f"a15_{slug}_{marca}@test.local"[:255],
            is_active=True,
        ),
    )
    usuario = _crear_usuario(
        db,
        f"Admin Graficas A15 {slug}",
        f"a15_admin_{slug}_{marca}@test.local"[:255],
    )
    membresia = create_company_admin_service(db, 0, company.id, usuario.id)
    return company, membresia, usuario


class SerieUnitariaTests(unittest.TestCase):
    """Reglas de ``construir_puntos`` sin base de datos."""

    def test_dias_vacios_conservan_el_saldo_y_usan_decimal(self):
        filas = [
            SimpleNamespace(
                day=date(2026, 10, 27),
                total_income=Decimal("10.005"),
                total_expense=Decimal("0"),
            ),
        ]
        puntos = construir_puntos(
            date(2026, 10, 26),
            date(2026, 10, 28),
            Decimal("100.00"),
            filas,
        )

        self.assertEqual(
            [p.date for p in puntos],
            [date(2026, 10, 26), date(2026, 10, 27), date(2026, 10, 28)],
        )
        self.assertEqual(puntos[0].balance, Decimal("100.00"))
        self.assertEqual(puntos[0].total_income, Decimal("0.00"))
        self.assertEqual(puntos[1].total_income, Decimal("10.01"))
        self.assertEqual(puntos[1].balance, Decimal("110.01"))
        self.assertEqual(puntos[2].balance, Decimal("110.01"))
        for punto in puntos:
            self.assertIsInstance(punto.balance, Decimal)
            self.assertEqual(
                punto.net, punto.total_income - punto.total_expense
            )


class Actividad15Tests(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        _verificar_guardas()

        cls.db = SessionLocal()
        cls.marca = datetime.now().strftime("%Y%m%d%H%M%S%f")
        cls.empresas_creadas: list[int] = []

        try:
            rol_consulta = get_role_by_code(cls.db, "CONSULTA")
            if get_role_by_code(cls.db, "ADMINISTRADOR") is None or (
                rol_consulta is None
            ):
                raise SystemExit(
                    "faltan los roles oficiales; ejecute setup_pruebas.py"
                )

            # ------------------------------------------------ empresa A
            (
                cls.empresa_a,
                cls.admin_a,
                cls.usuario_admin_a,
            ) = _crear_empresa(cls.db, cls.marca, "ctl")
            cls.empresas_creadas.append(cls.empresa_a.id)
            cls.email_admin = cls.usuario_admin_a.email

            usuario_consulta = _crear_usuario(
                cls.db,
                "Consulta Graficas A15",
                f"a15_consulta_{cls.marca}@test.local"[:255],
            )
            membresia_consulta = create_company_user_service(
                cls.db,
                cls.admin_a.id,
                cls.empresa_a.id,
                usuario_consulta.id,
            )
            assign_role_service(
                cls.db,
                cls.admin_a.id,
                membresia_consulta.id,
                rol_consulta.id,
            )
            cls.email_consulta = usuario_consulta.email

            cls.banco = _crear_cuenta(
                cls.db, cls.admin_a.id, cls.empresa_a.id,
                "Banco A15", AccountType.DEBIT,
            )
            cls.caja = _crear_cuenta(
                cls.db, cls.admin_a.id, cls.empresa_a.id,
                "Caja A15", AccountType.CASH,
            )
            cls.ahorro = _crear_cuenta(
                cls.db, cls.admin_a.id, cls.empresa_a.id,
                "Ahorro A15", AccountType.SAVINGS,
            )
            cls.ingreso = _crear_concepto(
                cls.db, cls.admin_a.id, cls.empresa_a.id,
                "Ingreso A15", ConceptType.INCOME,
            )
            cls.egreso = _crear_concepto(
                cls.db, cls.admin_a.id, cls.empresa_a.id,
                "Egreso A15", ConceptType.EXPENSE,
            )
            for cuenta in (cls.banco, cls.caja, cls.ahorro):
                _asignar(cls.db, cls.admin_a.id, cuenta.id, cls.ingreso.id)
                _asignar(cls.db, cls.admin_a.id, cuenta.id, cls.egreso.id)

            def mov(cuenta, concepto, tipo, monto, dia, texto):
                return _movimiento(
                    cls.db, cls.admin_a.id, cuenta.id, concepto.id, tipo,
                    monto, datetime(2026, 10, dia, 12, 0, 0),
                    cls.usuario_admin_a.id, texto,
                )

            ingreso, egreso = TransactionType.INCOME, TransactionType.EXPENSE
            mov(cls.banco, cls.ingreso, ingreso, "1000.00", 25,
                "A15 Banco ingreso previo")
            mov(cls.banco, cls.ingreso, ingreso, "3000.00", 26,
                "A15 Banco ingreso 26")
            mov(cls.banco, cls.egreso, egreso, "1200.00", 27,
                "A15 Banco egreso 27")
            mov(cls.banco, cls.egreso, egreso, "1000.00", 28,
                "A15 Banco egreso 28")
            mov(cls.caja, cls.ingreso, ingreso, "500.00", 26,
                "A15 Caja ingreso 26")
            mov(cls.caja, cls.egreso, egreso, "700.00", 29,
                "A15 Caja egreso 29")

            # Movimiento inactivo: no debe aparecer en ninguna serie.
            inactivo = mov(cls.banco, cls.ingreso, ingreso, "999.99", 27,
                           "A15 Banco movimiento eliminado")
            delete_transaction_service(cls.db, cls.admin_a.id, inactivo.id)

            # ------------------------------------------------ empresa B
            (
                cls.empresa_b,
                cls.admin_b,
                cls.usuario_admin_b,
            ) = _crear_empresa(cls.db, cls.marca, "otra")
            cls.empresas_creadas.append(cls.empresa_b.id)
            cls.cuenta_b = _crear_cuenta(
                cls.db, cls.admin_b.id, cls.empresa_b.id,
                "Cuenta Secreta Beta A15", AccountType.DEBIT,
            )
            ingreso_b = _crear_concepto(
                cls.db, cls.admin_b.id, cls.empresa_b.id,
                "Ingreso Beta A15", ConceptType.INCOME,
            )
            _asignar(cls.db, cls.admin_b.id, cls.cuenta_b.id, ingreso_b.id)
            _movimiento(
                cls.db, cls.admin_b.id, cls.cuenta_b.id, ingreso_b.id,
                TransactionType.INCOME, "4321.09",
                datetime(2026, 10, 27, 12, 0, 0),
                cls.usuario_admin_b.id, "A15 ingreso Beta",
            )

            cls.token_admin = _login(cls.email_admin)
            cls.token_consulta = _login(cls.email_consulta)
        except BaseException:
            cls._limpiar()
            raise

    @classmethod
    def _limpiar(cls):
        try:
            cls.db.rollback()
            for company_id in cls.empresas_creadas:
                _borrar_empresa(cls.db, company_id)
        finally:
            cls.db.close()

    @classmethod
    def tearDownClass(cls):
        cls._limpiar()

    # ----------------------------------------------------------- ayudantes

    def _serie_cuenta(self, cuenta_id, token=None, periodo=PERIODO):
        variables = {"accountId": str(cuenta_id), **periodo}
        return _gql(SERIE_CUENTA, variables, token or self.token_admin)

    def _serie_empresa(self, token=None, periodo=PERIODO):
        return _gql(SERIE_EMPRESA, dict(periodo), token or self.token_admin)

    def _datos(self, respuesta: dict, campo: str) -> dict:
        self.assertEqual(_error(respuesta), "", respuesta)
        return respuesta["data"][campo]

    # -------------------------------------------------------------- casos

    def test_01_g01_banco_termina_en_1800(self):
        serie = self._datos(
            self._serie_cuenta(self.banco.id), "accountFinancialSeries"
        )

        self.assertEqual(serie["accountName"], "Banco A15")
        self.assertEqual(serie["currency"], "MXN")
        self.assertEqual(_d(serie["openingBalance"]), Decimal("1000.00"))
        self.assertEqual(_como_tuplas(serie["points"]), ESPERADO_BANCO)
        self.assertEqual(_d(serie["closingBalance"]), Decimal("1800.00"))

        # El último punto coincide con accountBalance.closingBalance.
        balance = self._datos(
            _gql(
                BALANCE_CUENTA,
                {"accountId": str(self.banco.id), **PERIODO},
                self.token_admin,
            ),
            "accountBalance",
        )
        self.assertEqual(
            _d(serie["points"][-1]["balance"]),
            _d(balance["closingBalance"]),
        )

    def test_02_g02_caja_termina_en_rojo(self):
        serie = self._datos(
            self._serie_cuenta(self.caja.id), "accountFinancialSeries"
        )

        self.assertEqual(_como_tuplas(serie["points"]), ESPERADO_CAJA)
        self.assertEqual(_d(serie["closingBalance"]), Decimal("-200.00"))

    def test_03_g03_ahorro_sin_movimientos(self):
        serie = self._datos(
            self._serie_cuenta(self.ahorro.id), "accountFinancialSeries"
        )

        self.assertEqual([p["date"] for p in serie["points"]], FECHAS)
        for punto in serie["points"]:
            self.assertEqual(_d(punto["totalIncome"]), Decimal("0"))
            self.assertEqual(_d(punto["totalExpense"]), Decimal("0"))
            self.assertEqual(_d(punto["balance"]), Decimal("0"))
        self.assertEqual(_d(serie["closingBalance"]), Decimal("0.00"))

    def test_04_g04_empresa_termina_en_1600(self):
        serie = self._datos(
            self._serie_empresa(), "companyFinancialSeries"
        )

        self.assertEqual(serie["companyId"], str(self.empresa_a.id))
        self.assertEqual(_d(serie["openingBalance"]), Decimal("1000.00"))
        self.assertEqual(_como_tuplas(serie["points"]), ESPERADO_EMPRESA)
        self.assertEqual(_d(serie["closingBalance"]), Decimal("1600.00"))

        general = self._datos(
            _gql(BALANCE_GENERAL, dict(PERIODO), self.token_admin),
            "generalBalance",
        )
        self.assertEqual(
            _d(serie["points"][-1]["balance"]),
            _d(general["closingBalance"]),
        )
        self.assertEqual(
            _d(serie["openingBalance"]), _d(general["openingBalance"])
        )

    def test_05_g05_otro_periodo_cambia_la_serie(self):
        periodo = {"fromDate": "2026-10-28", "toDate": "2026-10-29"}
        serie = self._datos(
            self._serie_empresa(periodo=periodo), "companyFinancialSeries"
        )

        self.assertEqual(serie["fromDate"], "2026-10-28")
        self.assertEqual(serie["toDate"], "2026-10-29")
        self.assertEqual(
            [p["date"] for p in serie["points"]],
            ["2026-10-28", "2026-10-29"],
        )
        # Saldo inicial al 28: 1,000 + 3,500 − 1,200 = 3,300.
        self.assertEqual(_d(serie["openingBalance"]), Decimal("3300.00"))
        self.assertEqual(_d(serie["closingBalance"]), Decimal("1600.00"))

    def test_06_g06_suma_de_cierres_igual_al_cierre_general(self):
        general = self._datos(
            _gql(BALANCE_GENERAL, dict(PERIODO), self.token_admin),
            "generalBalance",
        )
        suma = sum(
            (_d(c["closingBalance"]) for c in general["accounts"]),
            Decimal("0"),
        )

        self.assertEqual(len(general["accounts"]), 3)
        self.assertEqual(suma, Decimal("1600.00"))
        self.assertEqual(suma, _d(general["closingBalance"]))

        serie = self._datos(self._serie_empresa(), "companyFinancialSeries")
        self.assertEqual(suma, _d(serie["points"][-1]["balance"]))

        en_rojo = [c["accountName"] for c in general["accounts"]
                   if c["isInRed"]]
        self.assertEqual(en_rojo, ["Caja A15"])

    def test_07_g07_consulta_lee_las_graficas_y_no_escribe(self):
        serie = self._datos(
            self._serie_empresa(token=self.token_consulta),
            "companyFinancialSeries",
        )
        self.assertEqual(_d(serie["closingBalance"]), Decimal("1600.00"))

        respuesta = _gql(
            CREAR_MOVIMIENTO,
            {
                "input": {
                    "accountId": self.banco.id,
                    "conceptId": self.ingreso.id,
                    "transactionType": "INCOME",
                    "amount": "1.00",
                    "transactionDate": "2026-10-30T12:00:00",
                }
            },
            self.token_consulta,
        )
        self.assertIn("transactions.write", _error(respuesta))
        self.assertIsNone(respuesta.get("data"))

    def test_08_g08_sin_token_o_token_invalido(self):
        for token in (None, "no-es-un-jwt", _firmar({"sub": "1"})):
            with self.subTest(token=token):
                respuesta = _gql(SERIE_EMPRESA, dict(PERIODO), token)
                self.assertNotEqual(_error(respuesta), "")
                self.assertIsNone(respuesta.get("data"))

                respuesta = _gql(
                    SERIE_CUENTA,
                    {"accountId": str(self.banco.id), **PERIODO},
                    token,
                )
                self.assertNotEqual(_error(respuesta), "")
                self.assertIsNone(respuesta.get("data"))

    def test_09_g09_cuenta_de_otra_empresa_se_rechaza(self):
        ajena = self._serie_cuenta(self.cuenta_b.id)
        inexistente = self._serie_cuenta(999999999)

        self.assertIsNone(ajena.get("data"))
        self.assertEqual(_error(ajena), "La cuenta no existe")
        # La cuenta ajena responde igual que una inexistente.
        self.assertEqual(_error(ajena), _error(inexistente))

        texto = str(ajena)
        self.assertNotIn("Secreta Beta", texto)
        self.assertNotIn("4321", texto)

        # La empresa sale del token: el admin de A nunca ve los datos de B.
        serie = self._datos(self._serie_empresa(), "companyFinancialSeries")
        self.assertEqual(serie["companyId"], str(self.empresa_a.id))
        self.assertNotIn("4321", str(serie))

    def test_10_g10_nuevo_movimiento_cambia_barra_y_saldo(self):
        antes = self._datos(self._serie_empresa(), "companyFinancialSeries")

        respuesta = _gql(
            CREAR_MOVIMIENTO,
            {
                "input": {
                    "accountId": self.banco.id,
                    "conceptId": self.ingreso.id,
                    "transactionType": "INCOME",
                    "amount": "250.00",
                    "transactionDate": "2026-10-30T12:00:00",
                    "shortDescription": "A15 G10 nuevo ingreso",
                }
            },
            self.token_admin,
        )
        movimiento = self._datos(respuesta, "createTransaction")

        try:
            despues = self._datos(
                self._serie_empresa(), "companyFinancialSeries"
            )
            ultimo_antes = antes["points"][-1]
            ultimo_despues = despues["points"][-1]

            self.assertEqual(
                _d(ultimo_despues["totalIncome"]),
                _d(ultimo_antes["totalIncome"]) + Decimal("250.00"),
            )
            self.assertEqual(
                _d(ultimo_despues["balance"]),
                _d(ultimo_antes["balance"]) + Decimal("250.00"),
            )
            # Los días anteriores no cambian.
            self.assertEqual(antes["points"][:-1], despues["points"][:-1])
        finally:
            self.db.rollback()
            delete_transaction_service(
                self.db, self.admin_a.id, int(movimiento["id"])
            )

        restaurada = self._datos(
            self._serie_empresa(), "companyFinancialSeries"
        )
        self.assertEqual(restaurada["points"], antes["points"])

    def test_11_movimiento_inactivo_no_participa(self):
        serie = self._datos(
            self._serie_cuenta(self.banco.id), "accountFinancialSeries"
        )
        dia_27 = serie["points"][1]

        self.assertEqual(dia_27["date"], "2026-10-27")
        self.assertEqual(_d(dia_27["totalIncome"]), Decimal("0"))
        self.assertNotIn("999.99", str(serie))

    def test_12_periodo_invalido(self):
        invertido = self._serie_empresa(
            periodo={"fromDate": "2026-10-30", "toDate": "2026-10-26"}
        )
        self.assertIn("fromDate", _error(invertido))
        self.assertIsNone(invertido.get("data"))

        largo = self._serie_empresa(
            periodo={"fromDate": "2024-01-01", "toDate": "2026-10-30"}
        )
        self.assertIn("366", _error(largo))
        self.assertIsNone(largo.get("data"))


if __name__ == "__main__":
    unittest.main()
