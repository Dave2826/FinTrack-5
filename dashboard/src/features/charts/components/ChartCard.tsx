import type { ReactNode } from 'react'
import type { BalanceError } from '../../../lib/balanceErrors'

interface ChartCardProps {
  id: string
  /** El título es la pregunta que responde la gráfica. */
  title: string
  /** Periodo visible: `del 2026-11-01 al 2026-11-30 (UTC)`. */
  period: string | null
  loading: boolean
  isRefetching?: boolean
  error: BalanceError | null
  /** `true` cuando el periodo no tiene movimientos (estado vacío). */
  empty?: boolean
  emptyMessage?: string
  onRetry?: () => void
  /** Gráfica dibujada por la biblioteca. */
  chart: ReactNode
  /** Tabla equivalente: accesible y legible sin color. */
  table: ReactNode
  footer?: ReactNode
}

/**
 * Marco común de las gráficas: título, periodo, unidad, estados de carga,
 * error y vacío, y la tabla de datos que acompaña a cada dibujo.
 */
export function ChartCard({
  id,
  title,
  period,
  loading,
  isRefetching = false,
  error,
  empty = false,
  emptyMessage,
  onRetry,
  chart,
  table,
  footer,
}: ChartCardProps) {
  const titleId = `${id}-title`
  const showInitialLoading = loading && !isRefetching
  const isSessionError =
    error?.kind === 'expired' || error?.kind === 'unauthenticated'

  return (
    <section className="chart-card" aria-labelledby={titleId}>
      <header className="chart-card__header">
        <h3 id={titleId}>{title}</h3>
        {period ? (
          <p className="chart-card__meta">{`${period} · Importes en MXN`}</p>
        ) : null}
      </header>

      {isRefetching ? (
        <p className="dashboard-status" role="status">
          Actualizando gráfica…
        </p>
      ) : null}

      {showInitialLoading ? (
        <p className="dashboard-status chart-card__loading" role="status">
          Cargando gráfica…
        </p>
      ) : null}

      {isSessionError ? (
        <p className="dashboard-status" role="status">
          Cerrando sesión…
        </p>
      ) : error && !showInitialLoading ? (
        <div className="alert alert--error dashboard-alert" role="alert">
          <p>{error.message}</p>
          {onRetry && (error.kind === 'network' || error.kind === 'graphql') ? (
            <button
              className="button button--secondary dashboard-alert__action"
              type="button"
              onClick={onRetry}
            >
              Reintentar
            </button>
          ) : null}
        </div>
      ) : null}

      {!showInitialLoading && !error ? (
        <>
          {empty ? (
            <p className="chart-card__empty" role="note">
              {emptyMessage ?? 'No hay movimientos en este periodo.'}
            </p>
          ) : null}
          <div className="chart-card__plot">{chart}</div>
          {footer}
          <details className="chart-card__table">
            <summary>Ver los datos de la gráfica en una tabla</summary>
            {table}
          </details>
        </>
      ) : null}
    </section>
  )
}
