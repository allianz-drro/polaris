/// <reference types="vite/client" />
import React from 'react'
import ReactDOM from 'react-dom/client'
import { PublicClientApplication, LogLevel } from '@azure/msal-browser'
import type { Configuration } from '@azure/msal-browser'
import App from './App'

const clientId = import.meta.env.VITE_AZURE_CLIENT_ID as string | undefined
const tenantId = import.meta.env.VITE_AZURE_TENANT_ID as string | undefined

if (!clientId || !tenantId) {
  console.warn(
    '[POLARIS] VITE_AZURE_CLIENT_ID or VITE_AZURE_TENANT_ID not set. ' +
    'Authentication will not work. Copy .env.example to .env and fill in values.'
  )
}

const msalConfig: Configuration = {
  auth: {
    clientId: clientId ?? 'missing-client-id',
    authority: `https://login.microsoftonline.com/${tenantId ?? 'common'}`,
    redirectUri: window.location.origin,
    postLogoutRedirectUri: window.location.origin,
    navigateToLoginRequestUrl: true,
  },
  cache: {
    cacheLocation: 'sessionStorage',
    storeAuthStateInCookie: false,
  },
  system: {
    loggerOptions: {
      loggerCallback: (level, message, containsPii) => {
        if (containsPii) return
        switch (level) {
          case LogLevel.Error:
            console.error('[MSAL]', message)
            break
          case LogLevel.Warning:
            console.warn('[MSAL]', message)
            break
          default:
            if (import.meta.env.DEV) {
              console.debug('[MSAL]', message)
            }
        }
      },
      logLevel: import.meta.env.DEV ? LogLevel.Verbose : LogLevel.Error,
    },
  },
}

const msalInstance = new PublicClientApplication(msalConfig)

// Handle redirect promise on page load
msalInstance.initialize().then(() => {
  msalInstance.handleRedirectPromise().then((response) => {
    if (response?.accessToken) {
      sessionStorage.setItem('polaris_token', response.accessToken)
    }
  }).catch((err) => {
    console.error('[MSAL] Redirect error:', err)
  })

  const rootElement = document.getElementById('root')
  if (!rootElement) {
    throw new Error('Root element #root not found in DOM')
  }

  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <App msalInstance={msalInstance} />
    </React.StrictMode>
  )
})
