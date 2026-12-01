import { useState } from 'react'
import type { ReactNode } from 'react'
import { getDefaultUtcMonthRange } from '../lib/dateRange'
import type { DateRange } from '../lib/dateRange'
import { PeriodContext } from './context'

/**
 * Periodo compartido de la aplicación (Unidad III, Actividad 15).
 *
 * El dashboard financiero y las gráficas leen el mismo rango: al cambiarlo
 * en una sección, la otra abre con el mismo periodo. La validación sigue en
 * `lib/dateRange.ts` y el formulario en `DateRangeFilter`; aquí solo vive el
 * rango aplicado, para no duplicar la lógica de fechas en cada componente.
 */

export function PeriodProvider({ children }: { children: ReactNode }) {
  const [range, setRange] = useState<DateRange>(() =>
    getDefaultUtcMonthRange(),
  )

  return (
    <PeriodContext.Provider value={{ range, setRange }}>
      {children}
    </PeriodContext.Provider>
  )
}
