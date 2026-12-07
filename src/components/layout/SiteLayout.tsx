import { ArrowUpRight } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router'
import { ActionLink } from '../ui/ActionLink'
import { Brand } from './Brand'

export function SiteLayout() {
  const { pathname } = useLocation()
  const previousPath = useRef(pathname)
  const main = useRef<HTMLElement>(null)

  useEffect(() => {
    if (previousPath.current !== pathname) {
      previousPath.current = pathname
      document.documentElement.scrollTop = 0
      main.current?.focus({ preventScroll: true })
    }
  }, [pathname])

  return (
    <div className="flex min-h-dvh flex-col">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <div className="container-page site-header-inner">
          <Brand />
          <nav aria-label="Site navigation">
            <a className="header-text-link" href="/#how-it-works">How it works</a>
            <ActionLink className="header-action" to="/workspace" variant="secondary">
              Workspace <ArrowUpRight aria-hidden="true" size={16} />
            </ActionLink>
          </nav>
        </div>
      </header>
      <main className="grow" id="main-content" ref={main} tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container-page footer-inner">
          <Brand />
          <p>Travel together. Settle smarter.</p>
          <a className="footer-link" href="/#how-it-works">How it works</a>
        </div>
      </footer>
    </div>
  )
}
