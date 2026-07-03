import axios from 'axios'

const apiClient = axios.create({
  baseURL: '/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor: attach bearer token if present
apiClient.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem('polaris_token')
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor: on 401, clear token and reload
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      sessionStorage.removeItem('polaris_token')
      window.location.reload()
    }
    return Promise.reject(error)
  }
)

export { apiClient }
