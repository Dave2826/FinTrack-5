import type { MockedResponse } from '@apollo/client/testing'
import { GraphQLError } from 'graphql'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ACCOUNTS_QUERY } from '../src/api/operations/admin'
import {
  ACCOUNT_FINANCIAL_SERIES_QUERY,
  COMPANY_FINANCIAL_SERIES_QUERY,
} from '../src/api/operations/financialSeries'
import { GENERAL_BALANCE_QUERY } from '../src/api/operations/generalBalance'
import { ME_QUERY } from '../src/api/operations/session'
import { getDefaultUtcMonthRange } from '../src/lib/dateRange'
import {
  formatAxisMxn,
  sortAccountsById,
  sumDecimalStrings,
} from '../src/lib/chartNumbers'
import type { AdminAccount, SessionInfo } from '../src/types/admin'
import type { GeneralBalance } from '../src/types/balance'
import type { FinancialPoint } from '../src/types/financialSeries'
import { loginMock, makeJwt } from './helpers/auth'
import { renderApp } from './helpers/renderApp'

/*
 * Gráficas de la Actividad 15. Los datos de los mocks son los de control de
 * la sección 5.1 del enunciado (Banco, Caja y Ahorro del 26 al 30 de
 * octubre), puestos en el periodo por defecto de la pantalla.
 */

const EMAIL = 'admin_a@test.local'
const PASSWORD = 'clave-correcta'
const COMPANY_ID = 11
const RANGE = getDefaultUtcMonthRange()
const CONTROL = { fromDate: '2026-10-26', toDate: '2026-10-30' }

const ADMIN = [
  'accounts.read', 'accounts.write', 'company.users.read',
  'company.users.write', 'concepts.read', 'concepts.write', 'roles.read',
  'roles.write', 'transactions.read', 'transactions.write',
]
const CONSULTA = [
  'accounts.read', 'company.users.read', 'concepts.read', 'transactions.read',
]
const SIN_MOVIMIENTOS = ['accounts.read', 'concepts.read']

function session(permissions: string[], code = 'ADMINISTRADOR'): SessionInfo {
  return {
    companyUserId: 1,
    isAdmin: code === 'ADMINISTRADOR',
    permissions,
    company: { id: COMPANY_ID, name: 'FinTrack Demo' },
    user: { id: 1, name: 'Admin A', email: EMAIL },
    role: { id: 1, code, name: code },
  }
}

const ACCOUNTS: AdminAccount[] = [
  { id: 2, name: 'Caja', accountType: 'CASH', bankName: null, clabe: null,
    cardLastDigits: null, shortDescription: null, isActive: true },
  { id: 1, name: 'Banco', accountType: 'DEBIT', bankName: 'Banco Uno',
    clabe: null, cardLastDigits: null, shortDescription: null, isActive: true },
  { id: 3, name: 'Ahorro', accountType: 'SAVINGS', bankName: null,
    clabe: null, cardLastDigits: null, shortDescription: null, isActive: true },
]

function points(range: { fromDate: string }, rows: string[][]): FinancialPoint[] {
  const [year, month, day] = range.fromDate.split('-').map(Number)
  return rows.map(([totalIncome, totalExpense, net, balance], index) => ({
    date: `${year}-${String(month).padStart(2, '0')}-${String(day + index).padStart(2, '0')}`,
    totalIncome,
    totalExpense,
    net,
    balance,
  }))
}

const BANCO = [
  ['3000.00', '0.00', '3000.00', '4000.00'],
  ['0.00', '1200.00', '-1200.00', '2800.00'],
  ['0.00', '1000.00', '-1000.00', '1800.00'],
  ['0.00', '0.00', '0.00', '1800.00'],
  ['0.00', '0.00', '0.00', '1800.00'],
]
const CAJA = [
  ['500.00', '0.00', '500.00', '500.00'],
  ['0.00', '0.00', '0.00', '500.00'],
  ['0.00', '0.00', '0.00', '500.00'],
  ['0.00', '700.00', '-700.00', '-200.00'],
  ['0.00', '0.00', '0.00', '-200.00'],
]
const AHORRO = Array.from({ length: 5 }, () => ['0.00', '0.00', '0.00', '0.00'])
const EMPRESA = [
  ['3500.00', '0.00', '3500.00', '4500.00'],
  ['0.00', '1200.00', '-1200.00', '3300.00'],
  ['0.00', '1000.00', '-1000.00', '2300.00'],
  ['0.00', '700.00', '-700.00', '1600.00'],
  ['0.00', '0.00', '0.00', '1600.00'],
]

function account(
  accountId: string, accountName: string, openingBalance: string,
  totalIncome: string, totalExpense: string, closingBalance: string,
) {
  return {
    accountId, accountName, isActive: true, openingBalance, totalIncome,
    totalExpense,
    profit: sumDecimalStrings([totalIncome, `-${totalExpense}`]),
    closingBalance, isInRed: closingBalance.startsWith('-'), currency: 'MXN',
  }
}

function general(range: typeof RANGE): GeneralBalance {
  return {
    companyId: String(COMPANY_ID),
    fromDate: range.fromDate,
    toDate: range.toDate,
    openingBalance: '1000.00',
    totalIncome: '3500.00',
    totalExpense: '2900.00',
    profit: '600.00',
    closingBalance: '1600.00',
    accountsInRed: 1,
    isInRed: false,
    currency: 'MXN',
    // Desordenadas a propósito: la gráfica las ordena por accountId.
    accounts: [
      account('3', 'Ahorro', '0.00', '0.00', '0.00', '0.00'),
      account('1', 'Banco', '1000.00', '3000.00', '2200.00', '1800.00'),
      account('2', 'Caja', '0.00', '500.00', '700.00', '-200.00'),
    ],
  }
}

const login = (): MockedResponse =>
  loginMock({ email: EMAIL, password: PASSWORD, token: makeJwt(1800) })
const meMock = (info: SessionInfo): MockedResponse => ({
  request: { query: ME_QUERY },
  result: { data: { me: info } },
})
const accountsMock = (): MockedResponse => ({
  request: {
    query: ACCOUNTS_QUERY,
    variables: { companyId: COMPANY_ID, activeOnly: false },
  },
  result: { data: { accounts: ACCOUNTS } },
})
const generalMock = (range = RANGE): MockedResponse => ({
  request: { query: GENERAL_BALANCE_QUERY, variables: range },
  result: { data: { generalBalance: general(range) } },
})

function accountSeriesMock(
  id: string, name: string, rows: string[][], opening: string,
  range = RANGE,
): MockedResponse {
  const serie = points(range, rows)
  return {
    request: {
      query: ACCOUNT_FINANCIAL_SERIES_QUERY,
      variables: { accountId: id, ...range },
    },
    result: {
      data: {
        accountFinancialSeries: {
          accountId: id,
          accountName: name,
          currency: 'MXN',
          ...range,
          openingBalance: opening,
          closingBalance: serie[serie.length - 1].balance,
          points: serie,
        },
      },
    },
  }
}

function companySeriesMock(range = RANGE): MockedResponse {
  const serie = points(range, EMPRESA)
  return {
    request: { query: COMPANY_FINANCIAL_SERIES_QUERY, variables: range },
    result: {
      data: {
        companyFinancialSeries: {
          companyId: String(COMPANY_ID),
          currency: 'MXN',
          ...range,
          openingBalance: '1000.00',
          closingBalance: '1600.00',
          points: serie,
        },
      },
    },
  }
}

type UserEventApi = ReturnType<typeof userEvent.setup>

async function signIn(user: UserEventApi) {
  await user.type(screen.getByLabelText('Correo electrónico'), EMAIL)
  await user.type(screen.getByLabelText('Contraseña'), PASSWORD)
  await user.click(screen.getByRole('button', { name: 'Entrar' }))
}

function startAt(hash: string) {
  window.history.replaceState(null, '', `/${hash}`)
}

async function openTable(user: UserEventApi, card: HTMLElement) {
  await user.click(
    within(card).getByText('Ver los datos de la gráfica en una tabla'),
  )
  return within(card).getByRole('table')
}

describe('utilidades de las gráficas', () => {
  it('suma importes en centavos y ordena las cuentas de forma estable', () => {
    expect(sumDecimalStrings(['1800.00', '-200.00', '0.00'])).toBe('1600.00')
    expect(sumDecimalStrings(['0.10', '0.20'])).toBe('0.30')
    expect(sumDecimalStrings(['-0.50', '0.25'])).toBe('-0.25')
    expect(
      sortAccountsById([{ accountId: '10' }, { accountId: '2' }]).map(
        (a) => a.accountId,
      ),
    ).toEqual(['2', '10'])
    expect(formatAxisMxn(12500)).toBe('$12.5k')
    expect(formatAxisMxn(-200)).toBe('-$200')
  })
})

describe('gráficas: menú y acceso', () => {
  it('el rol Consulta ve el grupo Gráficas', async () => {
    const user = userEvent.setup()
    startAt('#/graficas/empresa')
    renderApp([
      login(), meMock(session(CONSULTA, 'CONSULTA')), companySeriesMock(),
      generalMock(),
    ])
    await signIn(user)

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Gráficas financieras' }),
    ).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Secciones' })
    expect(within(nav).getByRole('link', { name: /Por cuenta/ })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: /Empresa/ })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('sin transactions.read no se dibuja el grupo Gráficas', async () => {
    const user = userEvent.setup()
    startAt('#/admin/cuentas')
    renderApp([
      login(), meMock(session(SIN_MOVIMIENTOS, 'OTRO')), accountsMock(),
    ])
    await signIn(user)

    await screen.findByRole('heading', { level: 1, name: 'Dashboard administrativo' })
    const nav = screen.getByRole('navigation', { name: 'Secciones' })
    await screen.findByRole('link', { name: /Cuentas/ })
    expect(within(nav).queryByText('Gráficas')).not.toBeInTheDocument()
    expect(within(nav).queryByRole('link', { name: /Por cuenta/ })).not.toBeInTheDocument()
  })
})

describe('gráficas de la empresa', () => {
  it('G04: la línea global termina en el cierre de generalBalance y conserva los indicadores', async () => {
    const user = userEvent.setup()
    startAt('#/graficas/empresa')
    renderApp([
      login(), meMock(session(ADMIN)), companySeriesMock(), generalMock(),
    ])
    await signIn(user)

    const card = (
      await screen.findByRole('heading', {
        name: '¿Cómo se comportó la empresa en conjunto durante el periodo?',
      })
    ).closest('section') as HTMLElement

    expect(
      await within(card).findByText(/Último punto \$1,600\.00 · Cierre de generalBalance \$1,600\.00 · ✓ Coinciden/),
    ).toBeInTheDocument()
    expect(
      within(card).getByText(`Del ${RANGE.fromDate} al ${RANGE.toDate} (UTC) · Importes en MXN`),
    ).toBeInTheDocument()

    const table = await openTable(user, card)
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(5)
    expect(rows[0]).toHaveTextContent('$3,500.00')
    expect(rows[0]).toHaveTextContent('$4,500.00')
    expect(rows[4]).toHaveTextContent('$1,600.00')

    // Indicadores de la actividad 1 junto a la gráfica.
    const indicators = screen.getByRole('heading', { name: 'Indicadores del periodo' })
      .closest('section') as HTMLElement
    expect(within(indicators).getAllByText('$1,600.00').length).toBeGreaterThan(0)
  })

  it('G05: al cambiar el periodo cambian la consulta, las etiquetas y la serie', async () => {
    const user = userEvent.setup()
    startAt('#/graficas/empresa')
    renderApp([
      login(), meMock(session(ADMIN)), companySeriesMock(), generalMock(),
      companySeriesMock(CONTROL), generalMock(CONTROL),
    ])
    await signIn(user)
    await screen.findByText(/✓ Coinciden/)

    const from = screen.getByLabelText('Fecha inicial')
    const to = screen.getByLabelText('Fecha final')
    await user.clear(from)
    await user.type(from, CONTROL.fromDate)
    await user.clear(to)
    await user.type(to, CONTROL.toDate)
    await user.click(screen.getByRole('button', { name: 'Consultar' }))

    expect(
      await screen.findByText('Del 2026-10-26 al 2026-10-30 (UTC) · Importes en MXN'),
    ).toBeInTheDocument()
    const card = screen
      .getByRole('heading', { name: /comportó la empresa/ })
      .closest('section') as HTMLElement
    const table = await openTable(user, card)
    expect(within(table).getByText('2026-10-26')).toBeInTheDocument()
    expect(within(table).getByText('2026-10-30')).toBeInTheDocument()
  })
})

describe('gráficas por cuenta', () => {
  it('G01 y G06: abre la primera cuenta por id, termina en 1,800.00 y la suma de cierres coincide', async () => {
    const user = userEvent.setup()
    startAt('#/graficas/cuenta')
    renderApp([
      login(), meMock(session(ADMIN)), accountsMock(),
      accountSeriesMock('1', 'Banco', BANCO, '1000.00'), generalMock(),
    ])
    await signIn(user)

    const select = await screen.findByLabelText('Cuenta')
    expect(await within(select).findByRole('option', { name: 'Banco' })).toBeInTheDocument()
    expect(select).toHaveValue('1')

    expect(
      await screen.findByText(/Último punto \$1,800\.00 = saldo final de accountBalance \$1,800\.00/),
    ).toBeInTheDocument()

    expect(
      await screen.findByText(/Suma de saldos finales \$1,600\.00 · Cierre general \$1,600\.00 · ✓ Coinciden/),
    ).toBeInTheDocument()

    const comparison = screen
      .getByRole('heading', { name: /concentran los saldos/ })
      .closest('section') as HTMLElement
    const table = await openTable(user, comparison)
    const names = within(table)
      .getAllByRole('rowheader')
      .map((cell) => cell.textContent)
    expect(names).toEqual(['Banco', 'Caja', 'Ahorro'])
    expect(within(table).getByText('▼ En rojo')).toBeInTheDocument()
  })

  it('G02 y G03: Caja termina en rojo y Ahorro muestra el estado vacío', async () => {
    const user = userEvent.setup()
    startAt('#/graficas/cuenta')
    renderApp([
      login(), meMock(session(ADMIN)), accountsMock(),
      accountSeriesMock('1', 'Banco', BANCO, '1000.00'), generalMock(),
      accountSeriesMock('2', 'Caja', CAJA, '0.00'),
      accountSeriesMock('3', 'Ahorro', AHORRO, '0.00'),
    ])
    await signIn(user)
    await screen.findByText(/saldo final de accountBalance \$1,800\.00/)

    await user.selectOptions(screen.getByLabelText('Cuenta'), '2')
    expect(
      await screen.findByText(/▼ Termina en rojo · .*Último punto -\$200\.00 = saldo final de accountBalance -\$200\.00/),
    ).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Cuenta'), '3')
    expect(
      await screen.findByText(
        'La cuenta no tuvo movimientos en este periodo. Cada día aparece en cero y el saldo se conserva en $0.00.',
      ),
    ).toBeInTheDocument()
  })

  it('G09: una cuenta rechazada por el API muestra el error sin datos', async () => {
    const user = userEvent.setup()
    startAt('#/graficas/cuenta')
    renderApp([
      login(), meMock(session(ADMIN)), accountsMock(),
      {
        request: {
          query: ACCOUNT_FINANCIAL_SERIES_QUERY,
          variables: { accountId: '1', ...RANGE },
        },
        result: { errors: [new GraphQLError('La cuenta no existe')] },
      },
      generalMock(),
    ])
    await signIn(user)

    const card = (
      await screen.findByRole('heading', { name: /¿Cómo se movió la cuenta/ })
    ).closest('section') as HTMLElement
    expect(await within(card).findByRole('alert')).toBeInTheDocument()
    expect(within(card).queryByRole('table')).not.toBeInTheDocument()
    expect(within(card).queryByText(/Último punto/)).not.toBeInTheDocument()
  })
})
