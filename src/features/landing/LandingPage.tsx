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
    description: 'Keep everyone on the same plan, even when people join partway through.',
    icon: UsersRound,
  },
  {
    label: 'Track',
    title: 'Share costs fairly',
    description: 'Record who paid and split each cost among the travellers it applies to.',
    icon: ReceiptText,
  },
  {
    label: 'Settle',
    title: 'Know who owes whom',
    description: 'See the group’s balances and get a clear plan for settling up.',
    icon: Wallet,
  },
]

const sampleStops = ['Delhi', 'Jaipur', 'Pushkar', 'Udaipur']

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
            <ActionLink to="/workspace">
              Explore the workspace <ArrowUpRight aria-hidden="true" size={19} />
            </ActionLink>
            <ActionAnchor href="#how-it-works" variant="secondary">
              How it works <ArrowDown aria-hidden="true" size={17} />
            </ActionAnchor>
          </div>
          <p className="hero-status"><span aria-hidden="true" /> Phase 01 · Workspace preview</p>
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
            From the first stop to the final split, here’s what TripSplit is building for your group.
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
