import type { Service, ServiceFilters, ScopeEditRequest } from '../types'
import { apiClient } from './client'

export async function fetchServices(filters: ServiceFilters = {}): Promise<Service[]> {
  const params: Record<string, string> = {}
  if (filters.q) params['q'] = filters.q
  if (filters.area) params['area'] = filters.area
  if (filters.status) params['status'] = filters.status
  if (filters.track) params['track'] = filters.track
  if (filters.drci) params['drci'] = filters.drci
  if (filters.priority) params['priority'] = filters.priority

  const response = await apiClient.get<Service[]>('/services', { params })
  return response.data
}

export async function fetchService(id: number): Promise<Service> {
  const response = await apiClient.get<Service>(`/services/${id}`)
  return response.data
}

export async function updateScope(id: number, req: ScopeEditRequest): Promise<Service> {
  const response = await apiClient.patch<Service>(`/services/${id}/scope`, req)
  return response.data
}

export function exportCsv(): void {
  const token = sessionStorage.getItem('polaris_token')
  const url = '/api/services/export/csv'

  // Use anchor-based download to allow auth header via URL param fallback
  // If token exists, pass as query param; otherwise rely on session/cookie auth
  const anchor = document.createElement('a')
  anchor.href = token ? `${url}?token=${encodeURIComponent(token)}` : url
  anchor.download = 'polaris-services.csv'
  anchor.target = '_blank'
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
}
