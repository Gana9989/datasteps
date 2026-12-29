'use client'
import { createContext } from 'react'
import { LayoutDashboard } from 'lucide-react'
import WorkspaceTools from '../WorkspaceTools'
export const Track = createContext<(passed: boolean) => void>(() => {})
export function DashboardLink() {
  return (
    <>
      <WorkspaceTools />
      <a
        title="Learning dashboard"
        aria-label="Learning dashboard"
        className="icon-button ds-link"
        href="/dashboard/"
      >
        <LayoutDashboard size={19} />
      </a>
    </>
  )
}
