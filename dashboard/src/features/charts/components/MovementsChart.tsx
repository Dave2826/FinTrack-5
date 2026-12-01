import { useId } from 'react'
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  formatAxisMxn,
  formatShortDate,
  isNegativeDecimal,
  toChartNumber,
} from '../../../lib/chartNumbers'
import { formatMxn } from '../../../lib/format'
import type { FinancialPoint } from '../../../types/financialSeries'
import { CHART_COLORS } from './chartColors'
import type { ChartTooltipProps } from './chartColors'

interface MovementsChartProps {
  points: FinancialPoint[]
  /** Nombre accesible del dibujo, p. ej. «Movimientos diarios de Caja». */
  label: string
  /** Etiqueta de la línea: «Saldo de la cuenta» o «Saldo general». */
  balanceLabel: string
}

/** Orden fijo de la leyenda: ingresos, egresos y saldo. */
const LEGEND_ORDER = ['income', 'expense', 'balance']

interface ChartRow {
  day: string
  income: number
  expense: number
  balance: number
  point: FinancialPoint
}

function MovementsTooltip({
  active,
  payload,
  balanceLabel,
}: ChartTooltipProps & { balanceLabel: string }) {
  const row = payload?.[0]?.payload as ChartRow | undefined

  if (!active || !row) {
    return null
  }

  const { point } = row

  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip__title">{point.date}</p>
      <dl>
        <div>
          <dt>Ingresos</dt>
          <dd>{formatMxn(point.totalIncome)}</dd>
        </div>
        <div>
          <dt>Egresos</dt>
          <dd>{formatMxn(point.totalExpense)}</dd>
        </div>
        <div>
          <dt>Neto del día</dt>
          <dd>{formatMxn(point.net)}</dd>
        </div>
        <div>
          <dt>{balanceLabel}</dt>
          <dd
            className={
              isNegativeDecimal(point.balance) ? 'amount--negative' : undefined
            }
          >
            {formatMxn(point.balance)}
            {isNegativeDecimal(point.balance) ? ' (en rojo)' : ''}
          </dd>
        </div>
      </dl>
    </div>
  )
}

interface DotProps {
  cx?: number
  cy?: number
  payload?: ChartRow
}

/** Punto de la línea: los días con saldo negativo se marcan en rojo. */
function BalanceDot({ cx, cy, payload }: DotProps) {
  if (cx === undefined || cy === undefined || !payload) {
    return null
  }

  const negative = isNegativeDecimal(payload.point.balance)

  return (
    <circle
      cx={cx}
      cy={cy}
      r={negative ? 5 : 3.5}
      fill={negative ? CHART_COLORS.negative : CHART_COLORS.balance}
      stroke={CHART_COLORS.surface}
      strokeWidth={2}
    />
  )
}

/**
 * Barras de ingresos y egresos diarios con la línea del saldo acumulado.
 *
 * Un solo eje Y en MXN para las tres series: todas son importes. Las barras
 * de egresos llevan rayado además del color, y la línea usa marcadores, para
 * que las tres series se distingan sin depender solo del tono.
 */
export function MovementsChart({
  points,
  label,
  balanceLabel,
}: MovementsChartProps) {
  const hatchId = `hatch-${useId().replace(/:/g, '')}`

  const rows: ChartRow[] = points.map((point) => ({
    day: formatShortDate(point.date),
    income: toChartNumber(point.totalIncome),
    expense: toChartNumber(point.totalExpense),
    balance: toChartNumber(point.balance),
    point,
  }))

  return (
    <div role="img" aria-label={label} className="chart-plot">
      <ResponsiveContainer width="100%" height={380}>
        <ComposedChart
          data={rows}
          margin={{ top: 12, right: 16, bottom: 28, left: 16 }}
          barGap={2}
        >
          <defs>
            <pattern
              id={hatchId}
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="6" height="6" fill={CHART_COLORS.expense} />
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="6"
                stroke={CHART_COLORS.surface}
                strokeWidth="2"
              />
            </pattern>
          </defs>
          <CartesianGrid
            stroke={CHART_COLORS.grid}
            strokeDasharray="0"
            vertical={false}
          />
          <XAxis
            dataKey="day"
            tick={{ fill: CHART_COLORS.textSecondary, fontSize: 12 }}
            interval="preserveStartEnd"
            minTickGap={12}
            label={{
              value: 'Fecha',
              position: 'insideBottom',
              offset: -18,
              fill: CHART_COLORS.textSecondary,
            }}
          />
          <YAxis
            tickFormatter={formatAxisMxn}
            tick={{ fill: CHART_COLORS.textSecondary, fontSize: 12 }}
            width={72}
            label={{
              value: 'MXN',
              angle: -90,
              position: 'insideLeft',
              fill: CHART_COLORS.textSecondary,
            }}
          />
          <ReferenceLine y={0} stroke={CHART_COLORS.axis} strokeWidth={1.5} />
          <Tooltip
            content={(props) => (
              <MovementsTooltip
                active={props.active}
                payload={props.payload}
                balanceLabel={balanceLabel}
              />
            )}
            cursor={{ fill: 'rgba(15, 35, 31, 0.06)' }}
          />
          <Legend
            verticalAlign="top"
            height={32}
            itemSorter={(item) => LEGEND_ORDER.indexOf(String(item.dataKey))}
          />
          <Bar
            dataKey="income"
            name="Ingresos del día"
            fill={CHART_COLORS.income}
            radius={[4, 4, 0, 0]}
            maxBarSize={22}
            isAnimationActive={false}
          />
          <Bar
            dataKey="expense"
            name="Egresos del día"
            fill={`url(#${hatchId})`}
            stroke={CHART_COLORS.expense}
            radius={[4, 4, 0, 0]}
            maxBarSize={22}
            isAnimationActive={false}
          />
          <Line
            dataKey="balance"
            name={balanceLabel}
            type="linear"
            stroke={CHART_COLORS.balance}
            strokeWidth={2.5}
            dot={<BalanceDot />}
            activeDot={{ r: 6 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Tabla equivalente a la gráfica de movimientos. */
export function MovementsTable({
  points,
  caption,
  balanceLabel,
}: {
  points: FinancialPoint[]
  caption: string
  balanceLabel: string
}) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table chart-table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Fecha</th>
            <th scope="col">Ingresos</th>
            <th scope="col">Egresos</th>
            <th scope="col">Neto</th>
            <th scope="col">{balanceLabel}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.date}>
              <th scope="row">{point.date}</th>
              <td>{formatMxn(point.totalIncome)}</td>
              <td>{formatMxn(point.totalExpense)}</td>
              <td>{formatMxn(point.net)}</td>
              <td
                className={
                  isNegativeDecimal(point.balance)
                    ? 'amount--negative'
                    : undefined
                }
              >
                {formatMxn(point.balance)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
