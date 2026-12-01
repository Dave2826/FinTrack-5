import { DashboardHeader } from '../features/dashboard/components/DashboardHeader'
import { DashboardPage } from '../features/dashboard/DashboardPage'
import { AccountChartsPage } from '../features/charts/AccountChartsPage'
import { CompanyChartsPage } from '../features/charts/CompanyChartsPage'
import { PeriodProvider } from '../period/PeriodProvider'
import { AccountsAdminPage } from '../features/admin/AccountsAdminPage'
import { ConceptsAdminPage } from '../features/admin/ConceptsAdminPage'
import { RolesPermissionsPage } from '../features/admin/RolesPermissionsPage'
import { UsersAdminPage } from '../features/admin/UsersAdminPage'
import '../features/admin/admin.css'
import { SessionInfoProvider } from '../session/SessionInfoProvider'
import { AppNav } from './AppNav'
import { isAdminRoute, isChartsRoute } from './routes'
import type { AppRoute } from './routes'
import { useHashRoute } from './useHashRoute'

function Section({ route }: { route: AppRoute }) {
  switch (route) {
    case 'admin/usuarios':
      return <UsersAdminPage />
    case 'admin/cuentas':
      return <AccountsAdminPage />
    case 'admin/conceptos':
      return <ConceptsAdminPage />
    case 'admin/roles':
      return <RolesPermissionsPage />
    case 'graficas/cuenta':
      return <AccountChartsPage />
    case 'graficas/empresa':
      return <CompanyChartsPage />
    case 'financiero':
    default:
      return <DashboardPage />
  }
}

/**
 * Aplicación autenticada: mismo login, mismo encabezado y un menú que lleva
 * al dashboard financiero (actividad 1) o al administrativo (actividades 13
 * y 14: Usuarios, Cuentas, Conceptos y Roles y permisos).
 */
export function AppShell() {
  const [route, navigate] = useHashRoute()
  const section = isAdminRoute(route)
    ? 'administrativo'
    : isChartsRoute(route)
      ? 'graficas'
      : 'financiero'

  return (
    <SessionInfoProvider>
      <PeriodProvider>
      <div className="dashboard-page">
        <DashboardHeader section={section} />

        <div className="app-layout">
          <AppNav route={route} onNavigate={navigate} />
          <div className="app-layout__content">
            <Section route={route} />
          </div>
        </div>
      </div>
      </PeriodProvider>
    </SessionInfoProvider>
  )
}
