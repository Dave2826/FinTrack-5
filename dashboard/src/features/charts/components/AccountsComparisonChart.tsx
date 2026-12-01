import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  formatAxisMxn,
  isNegativeDecimal,
  sortAccountsById,
  toChartNumber,
} from '../../../lib/chartNumbers'
import { formatMxn } from '../../../lib/format'
import type { AccountBalance } from '../../../types/balance'
import { CHART_COLORS } from './chartColors'
import type { ChartTooltipProps } from './chartColors'

interface ComparisonRow {
  name: string
  opening: number
  closing: number
  account: AccountBalance
}

function accountLabel(account: AccountBalance): string {
  return isNegativeDecimal(account.closingBalance)
    ? `▼ ${account.accountName} (en rojo)`
    : account.accountName
}

function ComparisonTooltip({
  active,
  payload,
}: ChartTooltipProps) {
  const row = payload?.[0]?.payload as ComparisonRow | undefined

  if (!active || !row) {
    return null
  }

  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip__title">{row.account.accountName}</p>
      <dl>
        <div>
          <dt>Saldo inicial</dt>
          <dd>{formatMxn(row.account.openingBalance)}</dd>
        </div>
        <div>
          <dt>Saldo final</dt>
          <dd
            className={
              row.account.isInRed ? 'amount--negative' : undefined
            }
          >
            {formatMxn(row.account.closingBalance)}
            {row.account.isInRed ? ' (en rojo)' : ''}
          </dd>
        </div>
      </dl>
    </div>
  )
}

/**
 * Barras horizontales agrupadas: saldo inicial y saldo final por cuenta.
 * Un saldo final negativo se dibuja en rojo, a la izquierda del cero, y su
 * nombre lleva «▼ en rojo» para no depender del color. No se usa pastel:
 * una porción negativa no tiene interpretación.
 */
export function AccountsComparisonChart({
  accounts,
}: {
  accounts: AccountBalance[]
}) {
  const rows: ComparisonRow[] = sortAccountsById(accounts).map((account) => ({
    name: accountLabel(account),
    opening: toChartNumber(account.openingBalance),
    closing: toChartNumber(account.closingBalance),
    account,
  }))
  const height = Math.max(220, 90 + rows.length * 64)

  return (
    <div
      role="img"
      aria-label="Saldo inicial y saldo final por cuenta"
      className="chart-plot"
    >
      <ResponsiveContainer width="100%" height={height}>
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 8, right: 24, bottom: 28, left: 8 }}
          barGap={2}
        >
          <CartesianGrid stroke={CHART_COLORS.grid} horizontal={false} />
          <XAxis
            type="number"
            tickFormatter={formatAxisMxn}
            tick={{ fill: CHART_COLORS.textSecondary, fontSize: 12 }}
            label={{
              value: 'Saldo (MXN)',
              position: 'insideBottom',
              offset: -18,
              fill: CHART_COLORS.textSecondary,
            }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={270}
            tick={{ fill: CHART_COLORS.textSecondary, fontSize: 13 }}
            label={{
              value: 'Cuenta',
              angle: -90,
              position: 'insideLeft',
              fill: CHART_COLORS.textSecondary,
            }}
          />
          <ReferenceLine x={0} stroke={CHART_COLORS.axis} strokeWidth={1.5} />
          <Tooltip
            content={(props) => (
              <ComparisonTooltip active={props.active} payload={props.payload} />
            )}
            cursor={{ fill: 'rgba(15, 35, 31, 0.06)' }}
          />
          <Legend
            verticalAlign="top"
            height={32}
            itemSorter={(item) => (item.dataKey === 'opening' ? 0 : 1)}
          />
          <Bar
            dataKey="opening"
            name="Saldo inicial"
            fill={CHART_COLORS.opening}
            radius={4}
            maxBarSize={20}
            isAnimationActive={false}
          />
          <Bar
            dataKey="closing"
            name="Saldo final (rojo si es negativo)"
            fill={CHART_COLORS.balance}
            radius={4}
            maxBarSize={20}
            isAnimationActive={false}
          >
            {rows.map((row) => (
              <Cell
                key={row.account.accountId}
                fill={
                  row.account.isInRed
                    ? CHART_COLORS.negative
                    : CHART_COLORS.balance
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function AccountsComparisonTable({
  accounts,
}: {
  accounts: AccountBalance[]
}) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table chart-table">
        <caption>Saldo inicial y final por cuenta</caption>
        <thead>
          <tr>
            <th scope="col">Cuenta</th>
            <th scope="col">Saldo inicial</th>
            <th scope="col">Saldo final</th>
            <th scope="col">Estado</th>
          </tr>
        </thead>
        <tbody>
          {sortAccountsById(accounts).map((account) => (
            <tr key={account.accountId}>
              <th scope="row">{account.accountName}</th>
              <td>{formatMxn(account.openingBalance)}</td>
              <td
                className={account.isInRed ? 'amount--negative' : undefined}
              >
                {formatMxn(account.closingBalance)}
              </td>
              <td>{account.isInRed ? '▼ En rojo' : 'Positivo o en cero'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
