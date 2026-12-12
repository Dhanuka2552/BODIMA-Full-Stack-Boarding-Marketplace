import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'

export function DashboardSectionLink({ section, children, current }: {
  section: string
  children: ReactNode
  current?: string
}) {
  const { pathname, search, hash } = useLocation()
  const target = `#${section}`
  return <Link className="route-tab" to={{ pathname, search, hash: target }} onClick={event => {
    if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && hash === target) {
      document.getElementById(section)?.scrollIntoView()
    }
  }}
    aria-current={(current ?? hash) === target ? 'location' : undefined}>{children}</Link>
}
