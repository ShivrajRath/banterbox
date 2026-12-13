import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { cn } from '../lib/utils'

type Tone = 'info' | 'success' | 'error'
type ToastItem = { id: number; message: string; tone: Tone }

const ToastContext = createContext<{ notify: (message: string, tone?: Tone) => void } | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const counter = useRef(0)

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id))
  }, [])

  const notify = useCallback(
    (message: string, tone: Tone = 'info') => {
      counter.current += 1
      const id = counter.current
      setItems((current) => [...current.slice(-3), { id, message, tone }])
      window.setTimeout(() => dismiss(id), 3800)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ notify }), [notify])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex flex-col items-center gap-2 px-4 safe-bottom">
        {items.map((item) => (
          <div
            key={item.id}
            role="status"
            className={cn(
              'pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur rise',
              item.tone === 'error' && 'border-coral/40 bg-rose-50/95 text-rose-700',
              item.tone === 'success' && 'border-mint/40 bg-emerald-50/95 text-emerald-700',
              item.tone === 'info' && 'border-slate-900/15 bg-panel/95 text-slate-900',
            )}
          >
            {item.tone === 'error' ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-coral" />
            ) : item.tone === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mint" />
            ) : (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
            )}
            <span className="flex-1">{item.message}</span>
            <button type="button" onClick={() => dismiss(item.id)} aria-label="Dismiss" className="text-slate-500 hover:text-slate-900">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside ToastProvider')
  return context
}
