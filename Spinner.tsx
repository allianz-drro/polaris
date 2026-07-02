import React from 'react'

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  label?: string
}

const Spinner: React.FC<SpinnerProps> = ({ size = 'md', label }) => {
  return (
    <div className="spinner-container">
      <div className={`spinner spinner-${size}`} role="status" aria-label={label ?? 'Loading'} />
      {label && <span className="spinner-label">{label}</span>}
    </div>
  )
}

export default Spinner
