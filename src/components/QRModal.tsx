import { useEffect } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Copy, Share2, X } from 'lucide-react'

export function QRModal({
  open,
  code,
  inviteUrl,
  onClose,
  onCopy,
}: {
  open: boolean
  code: string
  inviteUrl: string
  onClose: () => void
  onCopy: () => void
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  if (!open) return null

  const share = async () => {
    if (!navigator.share) {
      onCopy()
      return
    }
    try {
      await navigator.share({
        title: 'Join my Banterbox party',
        text: `Room ${code} is open. Three simple party games, zero sign-ups.`,
        url: inviteUrl,
      })
    } catch {
      // The user dismissed the share sheet, or the browser refused it.
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/40 p-3 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Invite players"
      onClick={onClose}
    >
      <div
        className="card w-full max-w-md overflow-hidden p-5 rise sm:p-7"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Invite the crew</p>
            <h2 className="mt-1 font-display text-2xl font-black text-slate-900">Scan to join</h2>
          </div>
          <button type="button" className="btn-icon h-9 w-9" onClick={onClose} aria-label="Close invite">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mx-auto mt-5 w-fit rounded-3xl bg-white p-4 shadow-[0_18px_50px_-16px_rgba(0,0,0,.8)]">
          <QRCodeSVG
            value={inviteUrl}
            size={216}
            bgColor="#FFFFFF"
            fgColor="#0F172A"
            level="M"
            marginSize={2}
            title={`Invite link for room ${code}`}
          />
        </div>

        <div className="mt-5 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Room code</p>
          <p className="font-display text-5xl font-black tracking-[0.16em] text-amber">{code}</p>
          <p className="mt-2 text-sm text-slate-600">Point a phone camera at the code. No app needed.</p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" className="btn-ghost" onClick={onCopy}>
            <Copy className="h-4 w-4" /> Copy link
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              void share()
            }}
          >
            <Share2 className="h-4 w-4" /> Share
          </button>
        </div>
      </div>
    </div>
  )
}
