/**
 * Colores de las gráficas. Las tres series (ingresos, egresos y saldo) usan
 * tres tonos categóricos validados para daltonismo (ΔE CVD ≥ 12.6) sobre
 * fondo blanco. Como ingresos y egresos tienen poco contraste con el fondo,
 * cada gráfica incluye su tabla de datos y los egresos llevan rayado.
 * El rojo se reserva para el estado «en rojo» y siempre va con texto.
 */
export const CHART_COLORS = {
  income: '#00b894',
  expense: '#f47230',
  balance: '#257de0',
  opening: '#a3b2ad',
  negative: '#c62828',
  surface: '#ffffff',
  grid: '#e6eeeb',
  axis: '#62746e',
  textSecondary: '#62746e',
} as const

/** Lo único que los tooltips leen de Recharts. */
export interface ChartTooltipProps {
  active?: boolean
  payload?: ReadonlyArray<{ payload?: unknown }>
}
