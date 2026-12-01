/**
 * Conversión de importes para dibujar (Unidad III, Actividad 15).
 *
 * Los importes del negocio llegan del backend como cadenas decimales y se
 * presentan con `formatMxn`. La biblioteca de gráficas necesita números para
 * ubicar cada barra o punto: `toChartNumber` hace solo esa conversión. No se
 * usa para calcular totales.
 *
 * `sumDecimalStrings` existe para la comprobación visible de la comparación
 * de cuentas (suma de cierres = cierre general). Suma en centavos con
 * `BigInt`, sin punto flotante, y devuelve otra cadena decimal.
 */

const DECIMAL_PATTERN = /^(-?)(\d+)(?:\.(\d{1,2}))?$/

export function toChartNumber(value: string): number {
  if (!DECIMAL_PATTERN.test(value)) {
    throw new RangeError(`Importe inválido: "${value}"`)
  }

  return Number(value)
}

function toCents(value: string): bigint {
  const match = DECIMAL_PATTERN.exec(value)

  if (!match) {
    throw new RangeError(`Importe inválido: "${value}"`)
  }

  const [, sign, integerPart, decimalPart = ''] = match
  const cents = BigInt(integerPart) * 100n + BigInt(decimalPart.padEnd(2, '0'))

  return sign === '-' ? -cents : cents
}

export function sumDecimalStrings(values: readonly string[]): string {
  const total = values.reduce((sum, value) => sum + toCents(value), 0n)
  const negative = total < 0n
  const absolute = negative ? -total : total
  const integerPart = absolute / 100n
  const decimalPart = String(absolute % 100n).padStart(2, '0')

  return `${negative ? '-' : ''}${integerPart}.${decimalPart}`
}

export function sameDecimal(left: string, right: string): boolean {
  return toCents(left) === toCents(right)
}

export function isNegativeDecimal(value: string): boolean {
  return toCents(value) < 0n
}

/** Etiqueta corta para el eje: `$12k`, `-$1.5k`, `$850`. */
export function formatAxisMxn(value: number): string {
  const sign = value < 0 ? '-' : ''
  const absolute = Math.abs(value)

  if (absolute >= 1_000_000) {
    return `${sign}$${trim(absolute / 1_000_000)}M`
  }

  if (absolute >= 1_000) {
    return `${sign}$${trim(absolute / 1_000)}k`
  }

  return `${sign}$${trim(absolute)}`
}

function trim(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

/** `2026-11-05` → `05 nov` sin construir `Date` (no depende de la zona). */
const MONTHS = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
]

export function formatShortDate(isoDate: string): string {
  const [, month, day] = isoDate.split('-')
  const index = Number(month) - 1

  return MONTHS[index] ? `${day} ${MONTHS[index]}` : isoDate
}

export function periodLabel(fromDate: string, toDate: string): string {
  return `Del ${fromDate} al ${toDate} (UTC)`
}

/** Orden estable de las cuentas: por `accountId` numérico. */
export function sortAccountsById<T extends { accountId: string }>(
  accounts: readonly T[],
): T[] {
  return [...accounts].sort(
    (left, right) => Number(left.accountId) - Number(right.accountId),
  )
}
