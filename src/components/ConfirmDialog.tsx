import type { ReactNode } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { cn } from '../lib/utils'

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  body: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'primary'
  onConfirm: () => void
  onCancel: () => void
}) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onCancel}
    >
      <div className="card w-full max-w-sm p-5 rise" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-2xl',
                tone === 'danger' ? 'bg-coral/15 text-rose-700' : 'bg-amber/15 text-amber-deep',
              )}
            >
              <AlertTriangle className="h-5 w-5" />
            </span>
            <h2 className="font-display text-xl font-black text-slate-900">{title}</h2>
          </div>
          <button type="button" className="text-slate-500 hover:text-slate-900" onClick={onCancel} aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-4 text-sm leading-relaxed text-slate-700">{body}</div>
        <div className="mt-6 grid grid-cols-2 gap-2">
          <button type="button" className="btn-ghost" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={tone === 'danger' ? 'btn-primary' : 'btn-amber'} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
