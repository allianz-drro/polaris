import React from 'react'
import { useMsal, useAccount } from '@azure/msal-react'

interface ShellProps {
  children: React.ReactNode
}

const Shell: React.FC<ShellProps> = ({ children }) => {
  const { instance, accounts } = useMsal()
  const account = useAccount(accounts[0] ?? null)

  const displayName = account?.name ?? account?.username ?? 'User'
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const handleSignOut = () => {
    instance.logoutRedirect({
      postLogoutRedirectUri: window.location.origin,
    })
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <nav className="nav-bar">
        <div className="nav-brand">
          <span className="nav-logo">POLARIS</span>
          <span className="nav-subtitle">
            Platform for Onboarding, Lifecycle Assessment, Readiness &amp; Integration Services
          </span>
        </div>

        <div className="nav-spacer" />

        <div className="nav-user">
          <div className="nav-avatar" title={displayName}>
            {initials || '?'}
          </div>
          <span className="nav-username" title={displayName}>
            {displayName}
          </span>
          <button
            className="btn-secondary btn-sm"
            onClick={handleSignOut}
            type="button"
          >
            Sign Out
          </button>
        </div>
      </nav>

      <main className="main-content">
        {children}
      </main>
    </div>
  )
}

export default Shell
