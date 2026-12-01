/**
 * Tipos del contrato de series diarias (Unidad III, Actividad 15).
 * Los importes llegan como cadenas decimales; las fechas como `YYYY-MM-DD`.
 */

export interface FinancialPoint {
  date: string
  totalIncome: string
  totalExpense: string
  net: string
  balance: string
}

interface FinancialSeriesBase {
  currency: string
  fromDate: string
  toDate: string
  openingBalance: string
  closingBalance: string
  points: FinancialPoint[]
}

export interface AccountFinancialSeries extends FinancialSeriesBase {
  accountId: string
  accountName: string
}

export interface CompanyFinancialSeries extends FinancialSeriesBase {
  companyId: string
}

export interface AccountFinancialSeriesResult {
  accountFinancialSeries: AccountFinancialSeries
}

export interface CompanyFinancialSeriesResult {
  companyFinancialSeries: CompanyFinancialSeries
}

export interface AccountFinancialSeriesVariables {
  accountId: string
  fromDate: string
  toDate: string
}

export interface CompanyFinancialSeriesVariables {
  fromDate: string
  toDate: string
}
