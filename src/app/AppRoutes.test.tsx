import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from './AppRoutes'

function CurrentPath() {
  const location = useLocation()
  return <div hidden data-testid="current-path">{location.pathname + location.search}</div>
}

function openPage(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes authBackend={null} />
      <CurrentPath />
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

  it('routes the demo CTA through the private workspace guard', async () => {
    openPage('/')
    expect(screen.getByRole('link', { name: 'Create a trip' }).getAttribute('href')).toBe('/trips/new')
    expect(screen.getByRole('link', { name: 'Join a trip' }).getAttribute('href')).toBe('/join')
    fireEvent.click(screen.getByRole('link', { name: 'Explore demo' }))
    expect(await screen.findByRole('heading', { name: 'Sign in to TripSplit', level: 1 })).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('main'))
  })

  it('redirects the old preview link to the private demo sign-in', async () => {
    openPage('/trips/preview/itinerary')
    expect(await screen.findByRole('heading', { name: 'Sign in to TripSplit' })).toBeTruthy()
    expect(screen.getByTestId('current-path').textContent).toBe('/auth?returnTo=%2Ftrips%2Fdemo')
  })

  it('offers a working way home from an unknown nested route', () => {
    openPage('/trips/sample/unknown')

    expect(screen.getByRole('heading', { name: 'Page not found', level: 1 })).toBeTruthy()
    fireEvent.click(screen.getByRole('link', { name: 'Back to home' }))
    expect(screen.getByRole('heading', { name: 'Travel together. Settle smarter.', level: 1 })).toBeTruthy()
  })
})
