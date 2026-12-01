import { useContext, useState } from 'react'
import { getDefaultUtcMonthRange } from '../lib/dateRange'
import type { DateRange } from '../lib/dateRange'
import { PeriodContext } from './context'
import type { PeriodValue } from './context'

/**
 * Periodo aplicado. Fuera del proveedor (pruebas de un componente aislado)
 * conserva un estado local con el mismo valor inicial.
 */
export function usePeriod(): PeriodValue {
  const shared = useContext(PeriodContext)
  const [range, setRange] = useState<DateRange>(() =>
    getDefaultUtcMonthRange(),
  )

  return shared ?? { range, setRange }
}
