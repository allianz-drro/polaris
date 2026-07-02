import React, { useState, useCallback } from 'react'
import { MsalProvider, useIsAuthenticated, useMsal } from '@azure/msal-react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { IPublicClientApplication } from '@azure/msal-browser'
import type { ServiceFilters } from './types'
import { useServices } from './hooks/useServices'
import Shell from './components/layout/Shell'
import StatsRow from './components/dashboard/StatsRow'
import DrciBreakdown from './components/dashboard/DrciBreakdown'
import ServiceTable from './components/dashboard/ServiceTable'
import ServiceModal from './components/service/ServiceModal'
import './styles/globals.css'

/* ------------------------------------------------------------------ */
/* Query Client                                                          */
/* ------------------------------------------------------------------ */

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 30_000,
    },
  },
})

/* ------------------------------------------------------------------ */
/* Login Screen                                                          */
/* ------------------------------------------------------------------ */

const LoginScreen: React.FC = () => {
  const { instance } = useMsal()

  const handleLogin = () => {
    instance.loginRedirect({
      scopes: ['openid', 'profile', 'email'],
    })
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-logo">POLARIS</div>
        <div className="login-tagline">
          Platform for Onboarding, Lifecycle Assessment,<br />
          Readiness &amp; Integration Services
        </div>
        <div className="login-subtitle">
          Allianz Technology — DR Resiliency Orchestration
        </div>

        <div className="login-divider" />

        <button
          type="button"
          className="btn-primary"
          onClick={handleLogin}
          style={{ width: '100%', justifyContent: 'center', padding: '12px 24px', fontSize: '14px' }}
        >
          <svg width="18" height="18" viewBox="0 0 21 21" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
            <rect x="1" y="1" width="9" height="9" fill="#f25022"/>
            <rect x="11" y="1" width="9" height="9" fill="#7fba00"/>
            <rect x="1" y="11" width="9" height="9" fill="#00a4ef"/>
            <rect x="11" y="11" width="9" height="9" fill="#ffb900"/>
          </svg>
          Sign in with Azure AD
        </button>

        <div className="login-version">v1.0.0</div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                             */
/* ------------------------------------------------------------------ */

const Dashboard: React.FC = () => {
  const [filters, setFilters] = useState<ServiceFilters>({})
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null)

  const { data: services = [], isLoading } = useServices(filters)

  const handleFilterChange = useCallback((newFilters: ServiceFilters) => {
    setFilters(newFilters)
  }, [])

  const handleDrciFilter = useCallback((drci: string, statusFilter?: string) => {
    setFilters({
      drci,
      ...(statusFilter ? { status: statusFilter } : {}),
    })
  }, [])

  const handleServiceClick = useCallback((id: number) => {
    setSelectedServiceId(id)
  }, [])

  const handleModalClose = useCallback(() => {
    setSelectedServiceId(null)
  }, [])

  return (
    <Shell>
      {/* Stats Row */}
      <StatsRow
        services={services}
        activeFilter={filters}
        onFilterChange={handleFilterChange}
      />

      {/* Main grid: left sidebar (DRCI) + right (table) */}
      <div className="dashboard-grid">
        <div>
          <DrciBreakdown services={services} onDrciFilter={handleDrciFilter} />
        </div>

        <div style={{ minWidth: 0 }}>
          <ServiceTable
            services={services}
            filters={filters}
            onFilterChange={handleFilterChange}
            onServiceClick={handleServiceClick}
            isLoading={isLoading}
          />
        </div>
      </div>

      {/* Service Detail Modal */}
      {selectedServiceId !== null && (
        <ServiceModal serviceId={selectedServiceId} onClose={handleModalClose} />
      )}
    </Shell>
  )
}

/* ------------------------------------------------------------------ */
/* Authenticated App                                                     */
/* ------------------------------------------------------------------ */

const AuthenticatedApp: React.FC = () => {
  const isAuthenticated = useIsAuthenticated()

  if (!isAuthenticated) {
    return <LoginScreen />
  }

  return <Dashboard />
}

/* ------------------------------------------------------------------ */
/* Root App                                                              */
/* ------------------------------------------------------------------ */

interface AppProps {
  msalInstance: IPublicClientApplication
}

const App: React.FC<AppProps> = ({ msalInstance }) => {
  return (
    <MsalProvider instance={msalInstance}>
      <QueryClientProvider client={queryClient}>
        <AuthenticatedApp />
      </QueryClientProvider>
    </MsalProvider>
  )
}

export default App
