import { Link } from 'react-router'

export function DemoGuide({ tripId }: { tripId: string }) {
  const route = '/trips/'+tripId
  return <details className="trip-panel demo-guide" open>
    <summary>Explore this private demo</summary>
    <p>You’re Aman. Changes are saved in this copy alongside three example travellers.</p>
    <ul>
      <li><Link to={route+'/itinerary'}>Find Ajmer on the map</Link></li>
      <li><Link to={route+'/members'}>See Neha join on Day 4</Link></li>
      <li><Link to={route+'/expenses'}>Inspect the hotel and dinner split</Link></li>
      <li><Link to={route+'/analytics'}>Explore spending</Link></li>
      <li><Link to={route+'/settlement'}>Review proposed transfers</Link></li>
      <li><Link to={route+'/settings'}>Finalize this copy</Link></li>
      <li><Link to="/trips/demo">Resume or start a fresh copy</Link></li>
    </ul>
  </details>
}
