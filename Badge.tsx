import React from 'react'

type BadgeVariant = 'green' | 'gold' | 'red' | 'teal' | 'blue' | 'grey' | 'purple'

interface BadgeProps {
  text: string
  variant?: BadgeVariant
}

export function statusToVariant(text: string): BadgeVariant {
  const normalized = text?.trim().toLowerCase() ?? ''

  switch (normalized) {
    case 'onboarded':
      return 'green'
    case 'dr ready':
      return 'teal'
    case 'in scope':
      return 'blue'
    case 'out of scope':
      return 'grey'
    case 'critical':
      return 'red'
    case 'optional':
      return 'gold'
    case 'priority 1':
      return 'red'
    case 'priority 2':
      return 'gold'
    case 'priority 3':
      return 'blue'
    case 'complete':
      return 'green'
    case 'active':
      return 'blue'
    case 'pending':
      return 'grey'
    case 'scope tbd':
    case 'scope tbc':
      return 'gold'
    case 'partially onboarded':
      return 'gold'
    case 'not started':
      return 'grey'
    // DRCI classes
    case 'ndr':
      return 'grey'
    case '00h':
      return 'red'
    case '01h':
      return 'red'
    case '02h':
      return 'gold'
    case '04h':
      return 'blue'
    case '08h':
      return 'teal'
    // tracks
    case 'cv':
      return 'purple'
    case 'srm':
      return 'blue'
    // analysis type
    case 'document':
      return 'teal'
    case 'knowledge_base':
      return 'purple'
    default:
      return 'grey'
  }
}

const Badge: React.FC<BadgeProps> = ({ text, variant }) => {
  const resolvedVariant = variant ?? statusToVariant(text)
  return (
    <span className={`badge badge-${resolvedVariant}`}>
      {text}
    </span>
  )
}

export default Badge
