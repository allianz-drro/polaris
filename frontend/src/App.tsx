import React, { useState, useCallback } from 'react'
import { MsalProvider } from '@azure/msal-react'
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

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 2, staleTime: 30_000 } },
})

const Dashboard: React.FC = () => {
  const [filters, setFilters] = useState<ServiceFilters>({})
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null)
  const { data: services = [], isLoading } = useServices(filters)

  const handleFilterChange = useCallback((f: ServiceFilters) => setFilters(f), [])
  const handleDrciFilter = useCallback((drci: string, statusFilter?: string) => {
    setFilters({ drci, ...(statusFilter ? { status: statusFilter } : {}) })
  }, [])
  const handleServiceClick = useCallback((id: number) => setSelectedServiceId(id), [])
  const handleModalClose = useCallback(() => setSelectedServiceId(null), [])

  return (
    <Shell>
      <StatsRow services={services} activeFilter={filters} onFilterChange={handleFilterChange} />
      <div className="dashboard-grid">
        <div><DrciBreakdown services={services} onDrciFilter={handleDrciFilter} /></div>
        <div style={{ minWidth: 0 }}>
          <ServiceTable services={services} filters={filters} onFilterChange={handleFilterChange} onServiceClick={handleServiceClick} isLoading={isLoading} />
        </div>
      </div>
      {selectedServiceId !== null && (
        <ServiceModal serviceId={selectedServiceId} onClose={handleModalClose} />
      )}
    </Shell>
  )
}

interface AppProps { msalInstance: IPublicClientApplication }

const App: React.FC<AppProps> = ({ msalInstance }) => (
  <MsalProvider instance={msalInstance}>
    <QueryClientProvider client={queryClient}>
      <Dashboard />
    </QueryClientProvider>
  </MsalProvider>
)

export default App
