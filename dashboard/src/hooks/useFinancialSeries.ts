import { useQuery } from '@apollo/client'
import type { DocumentNode } from 'graphql'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import {
  ACCOUNT_FINANCIAL_SERIES_QUERY,
  COMPANY_FINANCIAL_SERIES_QUERY,
} from '../api/operations/financialSeries'
import { useAuth } from '../auth/useAuth'
import { toBalanceError } from '../lib/balanceErrors'
import type { BalanceError } from '../lib/balanceErrors'
import { validateDateRange } from '../lib/dateRange'
import type { DateRange } from '../lib/dateRange'
import type {
  AccountFinancialSeries,
  AccountFinancialSeriesResult,
  CompanyFinancialSeries,
  CompanyFinancialSeriesResult,
} from '../types/financialSeries'

export interface UseSeriesResult<T> {
  series: T | null
  loading: boolean
  isRefetching: boolean
  error: BalanceError | null
  refetch: () => Promise<void>
}

/**
 * Consulta común de las series. Igual que `useGeneralBalance`: la empresa la
 * decide el backend con el token, se usa `network-only` para no mostrar
 * datos de otra sesión y un rechazo de sesión cierra la sesión una vez.
 */
function useSeriesQuery<TResult, TSeries>(
  query: DocumentNode,
  variables: Record<string, string> | undefined,
  pick: (data: TResult) => TSeries,
): UseSeriesResult<TSeries> {
  const { status, logout } = useAuth()
  const enabled = status === 'authenticated' && variables !== undefined

  const { data, loading, error, refetch } = useQuery<TResult>(query, {
    variables,
    skip: !enabled,
    fetchPolicy: 'network-only',
    notifyOnNetworkStatusChange: true,
  })

  const seriesError = useMemo(
    () => (error ? toBalanceError(error) : null),
    [error],
  )
  const sessionInvalid =
    seriesError?.kind === 'expired' || seriesError?.kind === 'unauthenticated'
  const logoutRequested = useRef(false)

  useEffect(() => {
    if (status !== 'authenticated') {
      logoutRequested.current = false
      return
    }
    if (!sessionInvalid || logoutRequested.current) {
      return
    }
    logoutRequested.current = true
    void logout('expired')
  }, [sessionInvalid, status, logout])

  const refetchSeries = useCallback(async () => {
    if (enabled) {
      await refetch()
    }
  }, [enabled, refetch])

  return {
    series: sessionInvalid || !data || !enabled ? null : pick(data),
    loading,
    isRefetching: loading && data !== undefined,
    error: seriesError,
    refetch: refetchSeries,
  }
}

function useValidRange(range: DateRange) {
  return useMemo(() => {
    const validation = validateDateRange(range.fromDate, range.toDate)
    return validation.ok ? validation.range : null
  }, [range.fromDate, range.toDate])
}

export function useAccountFinancialSeries(
  accountId: string | null,
  range: DateRange,
): UseSeriesResult<AccountFinancialSeries> {
  const valid = useValidRange(range)
  const variables = useMemo(
    () =>
      valid && accountId
        ? { accountId, fromDate: valid.fromDate, toDate: valid.toDate }
        : undefined,
    [valid, accountId],
  )

  return useSeriesQuery<AccountFinancialSeriesResult, AccountFinancialSeries>(
    ACCOUNT_FINANCIAL_SERIES_QUERY,
    variables,
    (data) => data.accountFinancialSeries,
  )
}

export function useCompanyFinancialSeries(
  range: DateRange,
): UseSeriesResult<CompanyFinancialSeries> {
  const valid = useValidRange(range)
  const variables = useMemo(
    () => (valid ? { fromDate: valid.fromDate, toDate: valid.toDate } : undefined),
    [valid],
  )

  return useSeriesQuery<CompanyFinancialSeriesResult, CompanyFinancialSeries>(
    COMPANY_FINANCIAL_SERIES_QUERY,
    variables,
    (data) => data.companyFinancialSeries,
  )
}
