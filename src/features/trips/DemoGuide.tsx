import { Link } from 'react-router'

export function DemoGuide({ tripId }: { tripId: string }) {
  const route = '/trips/'+tripId
  return <details className="trip-panel demo-guide" open>
    <summary>Try the Rajasthan demo</summary>
    <p>You manage this private copy as Aman. Riya, Karan and Neha are example travellers. Edits and closure are saved for this copy.</p>
    <ol>
      <li><Link to={route+'/itinerary'}>Itinerary</Link> · Find Ajmer, added between Jaipur and Pushkar, and review stop attendance.</li>
      <li><Link to={route+'/members'}>Members</Link> · See Neha start on Day 4 and open the participation timeline.</li>
      <li><Link to={route+'/expenses'}>Expenses</Link> · Neha joins after the hotel and dinner, so those costs stay with the first three travellers. Open the hotel to see the fixed commitment, then try equal or exact shares and stop-linked suggestions.</li>
      <li><Link to={route+'/analytics'}>Analytics</Link> and <Link to={route+'/settlement'}>Settlement</Link> · See spending by category, the balances and the transfers. The Overview compares spending with the example budget.</li>
      <li><Link to={route+'/settings'}>Trip settings</Link> · Close the finances when you’re ready to save a final report.</li>
    </ol>
    <p>To try collaboration with another person, create your own trip and invite them from Trip settings.</p>
    <Link to="/trips/demo">Open demo options</Link>
  </details>
}
