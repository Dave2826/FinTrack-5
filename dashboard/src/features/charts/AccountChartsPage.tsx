import { useQuery } from '@apollo/client'
import { useMemo, useState } from 'react'
import { ACCOUNTS_QUERY } from '../../api/operations/admin'
import { useAccountFinancialSeries } from '../../hooks/useFinancialSeries'
import { useGeneralBalance } from '../../hooks/useGeneralBalance'
import { useSessionErrorGuard } from '../../hooks/useSessionErrorGuard'
import { readApiError } from '../../lib/apiErrors'
import {
  isNegativeDecimal,
  periodLabel,
  sameDecimal,
  sumDecimalStrings,
} from '../../lib/chartNumbers'
import { formatMxn } from '../../lib/format'
import { usePeriod } from '../../period/usePeriod'
import { useSessionInfo } from '../../session/useSessionInfo'
import type { AdminAccountsResult } from '../../types/admin'
import {
  AccountsComparisonChart,
  AccountsComparisonTable,
} from './components/AccountsComparisonChart'
import { ChartCard } from './components/ChartCard'
import { ChartsToolbar } from './components/ChartsToolbar'
import { MovementsChart, MovementsTable } from './components/MovementsChart'
import './charts.css'

/**
 * Gráficas por cuenta (3.1): movimientos diarios y saldo acumulado de la
 * cuenta elegida, y la comparación de saldos de todas las cuentas.
 */
export function AccountChartsPage() {
  const { range } = usePeriod()
  const { companyId } = useSessionInfo()
  const [chosenId, setChosenId] = useState<string | null>(null)

  // Las opciones salen de `accounts` de la empresa de la sesión.
  const accountsQuery = useQuery<
    AdminAccountsResult,
    { companyId: number; activeOnly: boolean }
  >(ACCOUNTS_QUERY, {
    variables:
      companyId === null ? undefined : { companyId, activeOnly: false },
    skip: companyId === null,
    fetchPolicy: 'network-only',
  })
  const accountsError = accountsQuery.error
    ? readApiError(accountsQuery.error)
    : null
  useSessionErrorGuard(accountsError)

  const accounts = useMemo(
    () =>
      [...(accountsQuery.data?.accounts ?? [])].sort((a, b) => a.id - b.id),
    [accountsQuery.data],
  )
  const selectedId =
    chosenId && accounts.some((a) => String(a.id) === chosenId)
      ? chosenId
      : accounts.length > 0
        ? String(accounts[0].id)
        : null

  const series = useAccountFinancialSeries(selectedId, range)
  const general = useGeneralBalance(range)

  const points = series.series?.points ?? []
  const isEmpty =
    points.length > 0 &&
    points.every(
      (p) =>
        sameDecimal(p.totalIncome, '0') && sameDecimal(p.totalExpense, '0'),
    )
  const closing = series.series?.closingBalance ?? null
  const accountsLoaded = !accountsQuery.loading && accountsQuery.data

  async function refreshAll() {
    await Promise.allSettled([
      accountsQuery.refetch(),
      series.refetch(),
      general.refetch(),
    ])
  }

  const sumOfClosings = general.balance
    ? sumDecimalStrings(general.balance.accounts.map((a) => a.closingBalance))
    : null

  return (
    <div className="dashboard-financial">
      <section className="dashboard-content charts-page" aria-labelledby="charts-title">
        <ChartsToolbar
          title="Gráficas por cuenta"
          lead="Elige una cuenta para ver en qué días se movió, si fue ingreso o egreso y cómo cambió su saldo. Los puntos los calcula el servidor."
          isUpdating={series.loading || general.loading}
          onRefresh={() => void refreshAll()}
        >
          <div className="field charts-controls__account">
            <label className="field__label" htmlFor="charts-account">
              Cuenta
            </label>
            <select
              id="charts-account"
              className="field__input"
              value={selectedId ?? ''}
              onChange={(event) => setChosenId(event.target.value)}
              disabled={accounts.length === 0}
            >
              {accounts.length === 0 ? (
                <option value="">
                  {accountsQuery.loading ? 'Cargando cuentas…' : 'Sin cuentas'}
                </option>
              ) : null}
              {accounts.map((account) => (
                <option key={account.id} value={String(account.id)}>
                  {account.isActive
                    ? account.name
                    : `${account.name} (inactiva)`}
                </option>
              ))}
            </select>
          </div>
        </ChartsToolbar>

        {accountsError && accountsError.kind !== 'session' ? (
          <div className="alert alert--error dashboard-alert" role="alert">
            <p>No se pudieron cargar las cuentas de la empresa.</p>
          </div>
        ) : null}

        {accountsLoaded && accounts.length === 0 ? (
          <p className="dashboard-empty">
            La empresa no tiene cuentas. Crea una en Dashboard administrativo →
            Cuentas.
          </p>
        ) : null}

        {selectedId ? (
          <ChartCard
            id="chart-account"
            title={`¿Cómo se movió ${series.series?.accountName ?? 'la cuenta'} día por día y cómo cambió su saldo?`}
            period={
              series.series
                ? periodLabel(series.series.fromDate, series.series.toDate)
                : null
            }
            loading={series.loading}
            isRefetching={series.isRefetching}
            error={series.error}
            empty={isEmpty}
            emptyMessage={
              closing
                ? `La cuenta no tuvo movimientos en este periodo. Cada día aparece en cero y el saldo se conserva en ${formatMxn(closing)}.`
                : undefined
            }
            onRetry={() => void series.refetch()}
            chart={
              series.series ? (
                <MovementsChart
                  points={points}
                  label={`Ingresos y egresos diarios y saldo acumulado de ${series.series.accountName}`}
                  balanceLabel="Saldo de la cuenta"
                />
              ) : null
            }
            footer={
              series.series && closing ? (
                <p
                  className={
                    isNegativeDecimal(closing)
                      ? 'chart-card__check chart-card__check--negative'
                      : 'chart-card__check'
                  }
                >
                  {isNegativeDecimal(closing) ? '▼ Termina en rojo · ' : ''}
                  {`Saldo inicial ${formatMxn(series.series.openingBalance)} · Último punto ${formatMxn(points[points.length - 1]?.balance ?? closing)} = saldo final de accountBalance ${formatMxn(closing)}`}
                </p>
              ) : null
            }
            table={
              <MovementsTable
                points={points}
                caption={`Serie diaria de ${series.series?.accountName ?? 'la cuenta'}`}
                balanceLabel="Saldo de la cuenta"
              />
            }
          />
        ) : null}

        <ChartCard
          id="chart-comparison"
          title="¿Qué cuentas concentran los saldos positivos o negativos?"
          period={
            general.balance
              ? periodLabel(general.balance.fromDate, general.balance.toDate)
              : null
          }
          loading={general.loading}
          isRefetching={general.isRefetching}
          error={general.error}
          empty={general.balance?.accounts.length === 0}
          emptyMessage="La empresa no tiene cuentas para comparar."
          onRetry={() => void general.refetch()}
          chart={
            general.balance ? (
              <AccountsComparisonChart accounts={general.balance.accounts} />
            ) : null
          }
          footer={
            general.balance && sumOfClosings ? (
              <p className="chart-card__check">
                {`Suma de saldos finales ${formatMxn(sumOfClosings)} · Cierre general ${formatMxn(general.balance.closingBalance)}`}
                {sameDecimal(sumOfClosings, general.balance.closingBalance)
                  ? ' · ✓ Coinciden'
                  : ' · ✗ No coinciden'}
              </p>
            ) : null
          }
          table={
            <AccountsComparisonTable
              accounts={general.balance?.accounts ?? []}
            />
          }
        />
      </section>
    </div>
  )
}
