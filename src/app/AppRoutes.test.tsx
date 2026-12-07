import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from './AppRoutes'

function openPage(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes authBackend={null} />
    </MemoryRouter>,
  )
}

describe('TripSplit foundation', () => {
  it('shows the branded landing page, a skip link, and the published workflow section', () => {
    openPage('/')

    expect(screen.getByRole('heading', { level: 1, name: 'Travel together. Settle smarter.' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Skip to content' }).getAttribute('href')).toBe('#main-content')
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'How it works' }).getAttribute('href')).toBe('#how-it-works')
    expect(screen.getByRole('region', { name: 'One trip. One place.' }).id).toBe('how-it-works')
    expect(screen.getByAltText(/winding road/i)).toBeTruthy()
  })

  it('routes the accepted landing CTA through the private workspace guard', async () => {
    openPage('/')

    fireEvent.click(screen.getByRole('link', { name: 'Explore the workspace' }))
    expect(await screen.findByRole('heading', { name: 'Sign in to TripSplit', level: 1 })).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('main'))
  })

  it.each([
    ['/trips/preview', 'Trip overview'],
    ['/trips/preview/itinerary', 'Itinerary'],
    ['/trips/preview/expenses', 'Expenses'],
    ['/trips/preview/members', 'Members'],
    ['/trips/preview/analytics', 'Analytics'],
    ['/trips/preview/settlement', 'Settlement'],
    ['/trips/preview/settings', 'Trip settings'],
  ])('labels the direct route %s as planned', (path, title) => {
    openPage(path)

    expect(screen.getByRole('heading', { name: title, level: 1 })).toBeTruthy()
    expect(screen.getByText(/Planned for Phase 0[2-6]/)).toBeTruthy()
    expect(screen.getByText(/unavailable in the current preview/)).toBeTruthy()
  })

  it('offers a working way home from an unknown nested route', () => {
    openPage('/trips/sample/unknown')

    expect(screen.getByRole('heading', { name: 'Page not found', level: 1 })).toBeTruthy()
    fireEvent.click(screen.getByRole('link', { name: 'Back to home' }))
    expect(screen.getByRole('heading', { name: 'Travel together. Settle smarter.', level: 1 })).toBeTruthy()
  })
})
