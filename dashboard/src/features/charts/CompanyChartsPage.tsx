import { useCompanyFinancialSeries } from '../../hooks/useFinancialSeries'
import { useGeneralBalance } from '../../hooks/useGeneralBalance'
import {
  isNegativeDecimal,
  periodLabel,
  sameDecimal,
} from '../../lib/chartNumbers'
import { formatMxn } from '../../lib/format'
import { usePeriod } from '../../period/usePeriod'
import { BalanceSummary } from '../dashboard/components/BalanceSummary'
import '../dashboard/dashboard.css'
import { ChartCard } from './components/ChartCard'
import { ChartsToolbar } from './components/ChartsToolbar'
import { MovementsChart, MovementsTable } from './components/MovementsChart'
import './charts.css'

/**
 * Gráficas globales de la empresa (3.2): ingresos y egresos diarios de
 * todas las cuentas y el saldo general acumulado, junto a los indicadores
 * de la actividad 1. La línea empieza en `generalBalance.openingBalance` y
 * termina en `generalBalance.closingBalance`.
 */
export function CompanyChartsPage() {
  const { range } = usePeriod()
  const series = useCompanyFinancialSeries(range)
  const general = useGeneralBalance(range)

  const points = series.series?.points ?? []
  const isEmpty =
    points.length > 0 &&
    points.every(
      (p) =>
        sameDecimal(p.totalIncome, '0') && sameDecimal(p.totalExpense, '0'),
    )
  const lastBalance = points[points.length - 1]?.balance ?? null

  async function refreshAll() {
    await Promise.allSettled([series.refetch(), general.refetch()])
  }

  return (
    <div className="dashboard-financial">
      <section
        className="dashboard-content charts-page"
        aria-labelledby="charts-title"
      >
        <ChartsToolbar
          title="Gráfica de la empresa"
          lead="Comportamiento conjunto de todas las cuentas. La gráfica explica visualmente los mismos indicadores del balance general."
          isUpdating={series.loading || general.loading}
          onRefresh={() => void refreshAll()}
        />

        <section
          className="dashboard-panel"
          aria-labelledby="charts-indicators-title"
        >
          <div className="dashboard-panel__heading">
            <h3 id="charts-indicators-title">Indicadores del periodo</h3>
          </div>
          {general.loading && !general.balance ? (
            <p className="dashboard-status" role="status">
              Cargando indicadores…
            </p>
          ) : null}
          {general.balance ? <BalanceSummary balance={general.balance} /> : null}
          {general.error &&
          general.error.kind !== 'expired' &&
          general.error.kind !== 'unauthenticated' ? (
            <div className="alert alert--error dashboard-alert" role="alert">
              <p>{general.error.message}</p>
            </div>
          ) : null}
        </section>

        <ChartCard
          id="chart-company"
          title="¿Cómo se comportó la empresa en conjunto durante el periodo?"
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
            series.series
              ? `No hubo movimientos en este periodo. El saldo general se conserva en ${formatMxn(series.series.closingBalance)}.`
              : undefined
          }
          onRetry={() => void series.refetch()}
          chart={
            series.series ? (
              <MovementsChart
                points={points}
                label="Ingresos y egresos diarios de todas las cuentas y saldo general acumulado"
                balanceLabel="Saldo general"
              />
            ) : null
          }
          footer={
            series.series && lastBalance && general.balance ? (
              <p
                className={
                  isNegativeDecimal(lastBalance)
                    ? 'chart-card__check chart-card__check--negative'
                    : 'chart-card__check'
                }
              >
                {`Empieza en ${formatMxn(series.series.openingBalance)} · Último punto ${formatMxn(lastBalance)} · Cierre de generalBalance ${formatMxn(general.balance.closingBalance)}`}
                {sameDecimal(lastBalance, general.balance.closingBalance)
                  ? ' · ✓ Coinciden'
                  : ' · ✗ No coinciden'}
              </p>
            ) : null
          }
          table={
            <MovementsTable
              points={points}
              caption="Serie diaria de la empresa"
              balanceLabel="Saldo general"
            />
          }
        />
      </section>
    </div>
  )
}
