import { gql } from '@apollo/client'

/**
 * Series diarias para las gráficas (Unidad III, Actividad 15).
 *
 * El backend calcula los puntos con Decimal y devuelve uno por día del
 * periodo, en orden ascendente. La empresa sale del token: la serie de la
 * empresa no recibe `companyId`, y la de una cuenta rechaza una cuenta
 * ajena con el mismo mensaje que una inexistente.
 */

export const ACCOUNT_FINANCIAL_SERIES_QUERY = gql`
  query AccountFinancialSeries(
    $accountId: ID!
    $fromDate: Date!
    $toDate: Date!
  ) {
    accountFinancialSeries(
      accountId: $accountId
      fromDate: $fromDate
      toDate: $toDate
    ) {
      accountId
      accountName
      currency
      fromDate
      toDate
      openingBalance
      closingBalance
      points {
        date
        totalIncome
        totalExpense
        net
        balance
      }
    }
  }
`

export const COMPANY_FINANCIAL_SERIES_QUERY = gql`
  query CompanyFinancialSeries($fromDate: Date!, $toDate: Date!) {
    companyFinancialSeries(fromDate: $fromDate, toDate: $toDate) {
      companyId
      currency
      fromDate
      toDate
      openingBalance
      closingBalance
      points {
        date
        totalIncome
        totalExpense
        net
        balance
      }
    }
  }
`
