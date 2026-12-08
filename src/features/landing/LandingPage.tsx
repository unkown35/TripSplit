import { ArrowDown, ArrowUpRight, Compass, MapPinned, ReceiptText, Route, UsersRound, Wallet } from 'lucide-react'
import { ActionAnchor, ActionLink } from '../../components/ui/ActionLink'
import { SectionIntro } from '../../components/ui/SectionIntro'
import roadImage from './rajasthan-road.webp'

const pillars = [
  {
    label: 'Plan',
    title: 'Build the route',
    description: 'Lay out every stop, stay, and connection in one shared itinerary.',
    icon: MapPinned,
  },
  {
    label: 'Collaborate',
    title: 'Travel as a group',
    description: 'Invite travellers to a shared itinerary and see who takes part at each stop.',
    icon: UsersRound,
  },
  {
    label: 'Track',
    title: 'Share costs fairly',
    description: 'FairSplit uses participation dates and gives you an allocation preview before you save.',
    icon: ReceiptText,
  },
  {
    label: 'Settle',
    title: 'Know who owes whom',
    description: 'See spending against the budget and use SettleIQ to simplify who pays whom.',
    icon: Wallet,
  },
]

const sampleStops = ['Delhi', 'Jaipur', 'Ajmer', 'Pushkar', 'Udaipur']

export function LandingPage() {
  return (
    <>
      <section className="container-page hero" aria-labelledby="hero-heading">
        <div className="hero-copy">
          <p className="eyebrow hero-eyebrow">
            <Compass aria-hidden="true" size={17} /> Group travel workspace
          </p>
          <h1 id="hero-heading">
            <span>Travel together.</span>{' '}
            <span className="hero-accent">Settle smarter.</span>
          </h1>
          <p className="hero-description">
            Bring the route, the group, and the expenses into one place.
            Keep the whole trip on track, even when plans change.
          </p>
          <div className="hero-actions">
            <ActionLink to="/trips/demo">
              Explore demo <ArrowUpRight aria-hidden="true" size={19} />
            </ActionLink>
            <ActionLink to="/trips/new" variant="secondary">Create a trip</ActionLink>
            <ActionLink to="/join" variant="secondary">Join a trip</ActionLink>
            <ActionAnchor href="#how-it-works" variant="secondary">
              How it works <ArrowDown aria-hidden="true" size={17} />
            </ActionAnchor>
          </div>
        </div>
        <figure className="hero-photo">
          <img
            src={roadImage}
            alt="A winding road through green hills toward a Rajasthan-inspired sandstone fort"
            fetchPriority="high"
          />
          <figcaption className="photo-caption">
            <Route aria-hidden="true" size={21} />
            <div>
              <p>Sample Rajasthan itinerary</p>
              <ol className="route-stops" role="list">
                {sampleStops.map((stop, index) => (
                  <li key={stop}>
                    {index > 0 && <span aria-hidden="true">→</span>}
                    {stop}
                  </li>
                ))}
              </ol>
            </div>
          </figcaption>
        </figure>
      </section>
      <section className="pillars-section" id="how-it-works" aria-labelledby="pillars-heading">
        <div className="container-page">
          <SectionIntro id="pillars-heading" label="How it works" title="One trip. One place.">
            Plan the route, track what the group spends, and settle from the same trip workspace.
          </SectionIntro>
          <ul className="pillar-grid" role="list">
            {pillars.map(({ label, title, description, icon: Icon }) => (
              <li className="pillar-card" key={label}>
                <span className="icon-tile" aria-hidden="true"><Icon size={22} /></span>
                <p className="pillar-label">{label}</p>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )
}
