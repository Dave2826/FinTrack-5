import type { ReactNode } from 'react'
import { DateRangeFilter } from '../../dashboard/components/DateRangeFilter'
import { usePeriod } from '../../../period/usePeriod'

interface ChartsToolbarProps {
  title: string
  lead: string
  isUpdating: boolean
  onRefresh: () => void
  children?: ReactNode
}

/**
 * Encabezado de las vistas de gráficas: título, periodo compartido con el
 * dashboard financiero, botón Actualizar y controles propios (la cuenta).
 */
export function ChartsToolbar({
  title,
  lead,
  isUpdating,
  onRefresh,
  children,
}: ChartsToolbarProps) {
  const { range, setRange } = usePeriod()

  return (
    <>
      <div className="dashboard-content__header">
        <p className="eyebrow">Gráficas financieras</p>
        <h2 id="charts-title">{title}</h2>
        <p className="dashboard-content__lead">{lead}</p>
      </div>

      <DateRangeFilter
        key={`${range.fromDate}|${range.toDate}`}
        range={range}
        onApply={setRange}
        isUpdating={isUpdating}
      />

      <div className="charts-controls">
        {children}
        <button
          className="button button--secondary charts-controls__refresh"
          type="button"
          onClick={onRefresh}
          disabled={isUpdating}
        >
          Actualizar
        </button>
      </div>
    </>
  )
}
