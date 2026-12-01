import { createContext } from 'react'
import type { DateRange } from '../lib/dateRange'

export interface PeriodValue {
  range: DateRange
  setRange: (range: DateRange) => void
}

export const PeriodContext = createContext<PeriodValue | null>(null)
