import { Link } from 'react-router'

export function Brand() {
  return (
    <Link className="brand" to="/" aria-label="TripSplit home">
      <img src="/tripsplit.svg" width="40" height="40" alt="" />
      <span>Trip<span className="brand-accent">Split</span></span>
    </Link>
  )
}
