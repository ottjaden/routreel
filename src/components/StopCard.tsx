import { useRef } from 'react'
import type { Stop } from '../types'
import type { Action } from '../state/project'
import { fileToPhoto } from '../lib/image'
import { IconCopy, IconGrip, IconImage, IconTrash, IconX } from '../icons/ui'

interface Props {
  stop: Stop
  index: number
  dispatch: (a: Action) => void
  dragging: boolean
  dropHint: 'before' | 'after' | null
  onDragStart: (e: React.DragEvent) => void
  onDragOver: (e: React.DragEvent) => void
  onDrop: (e: React.DragEvent) => void
  onDragEnd: () => void
}

export function StopCard({ stop, index, dispatch, dragging, dropHint, onDragStart, onDragOver, onDrop, onDragEnd }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const update = (patch: Partial<Stop>) => dispatch({ type: 'updateStop', id: stop.id, patch })

  return (
    <div
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={`relative rounded-2xl border bg-ink-850 transition ${dragging ? 'opacity-40' : ''} ${
        dropHint ? 'border-accent/60' : 'border-ink-700/70 hover:border-ink-600'
      }`}
    >
      {dropHint && (
        <div className={`absolute inset-x-3 h-0.5 rounded bg-accent ${dropHint === 'before' ? '-top-[7px]' : '-bottom-[7px]'}`} />
      )}
      <div className="flex items-center gap-2 p-2.5 pr-2">
        <div
          draggable
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          className="flex h-9 w-5 shrink-0 cursor-grab items-center justify-center text-ink-600 hover:text-ink-300 active:cursor-grabbing"
          title="Drag to reorder"
        >
          <IconGrip className="h-4 w-4" />
        </div>
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[12px] font-bold text-ink-950 shadow">
          {index + 1}
        </div>
        <div className="min-w-0 flex-1">
          <input
            value={stop.name}
            onChange={(e) => update({ name: e.target.value })}
            className="-mx-1 w-full truncate rounded-md bg-transparent px-1 py-0.5 text-[14px] font-semibold text-white hover:bg-white/[0.04] focus:bg-white/[0.06] focus:outline-none"
            aria-label="Place name"
            placeholder="Place name"
          />
          <div className="flex items-center gap-2">
            {stop.subtitle && <span className="truncate text-[11px] text-ink-400" title={stop.subtitle}>{stop.subtitle}</span>}
          </div>
        </div>

        {stop.photo ? (
          <div className="group relative shrink-0">
            <img src={stop.photo} alt="" className="h-10 w-10 rounded-lg object-cover ring-1 ring-white/10" />
            <button
              onClick={() => update({ photo: undefined })}
              className="absolute -right-1.5 -top-1.5 hidden h-5 w-5 items-center justify-center rounded-full bg-ink-950 text-white ring-1 ring-white/20 group-hover:flex"
              aria-label="Remove photo"
            >
              <IconX className="h-3 w-3" />
            </button>
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-1 border-t border-ink-700/50 px-2.5 py-1.5">
        <input
          type="date"
          value={stop.date ?? ''}
          onChange={(e) => update({ date: e.target.value || undefined })}
          className={`h-7 rounded-md bg-transparent px-1.5 text-[12px] hover:bg-white/[0.04] focus:outline-none ${stop.date ? 'text-ink-300' : 'text-ink-600'}`}
          aria-label="Date"
        />
        <div className="flex-1" />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (f) update({ photo: await fileToPhoto(f) })
            e.target.value = ''
          }}
        />
        <CardButton label={stop.photo ? 'Replace photo' : 'Add photo'} onClick={() => fileRef.current?.click()}>
          <IconImage className="h-4 w-4" />
        </CardButton>
        <CardButton label="Duplicate stop" onClick={() => dispatch({ type: 'duplicateStop', id: stop.id })}>
          <IconCopy className="h-4 w-4" />
        </CardButton>
        <CardButton label="Delete stop" danger onClick={() => dispatch({ type: 'removeStop', id: stop.id })}>
          <IconTrash className="h-4 w-4" />
        </CardButton>
      </div>
    </div>
  )
}

function CardButton({ label, onClick, children, danger }: { label: string; onClick: () => void; children: React.ReactNode; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`flex h-7 w-7 items-center justify-center rounded-md text-ink-400 transition hover:bg-white/[0.06] ${danger ? 'hover:text-red-400' : 'hover:text-white'}`}
    >
      {children}
    </button>
  )
}
