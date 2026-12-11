import type { ReactNode } from 'react'
import { Logo } from '../icons/ui'
import { navigate } from '../router'

export function Header({ name, onName, actions }: { name: string; onName: (n: string) => void; actions: ReactNode }) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-4 border-b border-ink-800 bg-ink-950 px-4">
      <a
        href="/"
        onClick={(e) => {
          e.preventDefault()
          navigate('/')
        }}
        className="flex items-center gap-2.5"
        title="Back to home"
      >
        <Logo className="h-7 w-7" />
        <span className="text-[15px] font-bold tracking-tight text-white">RouteReel</span>
      </a>
      <div className="h-5 w-px bg-ink-700" />
      <input
        value={name}
        onChange={(e) => onName(e.target.value)}
        className="w-72 rounded-lg bg-transparent px-2 py-1 text-[14px] font-medium text-ink-300 hover:bg-white/[0.04] focus:bg-white/[0.06] focus:text-white focus:outline-none"
        aria-label="Project name"
        placeholder="Untitled project"
      />
      <div className="flex-1" />
      <div className="flex items-center gap-2">{actions}</div>
    </header>
  )
}
