import { Volume2, VolumeX } from 'lucide-react'

export function SoundToggle({
  muted,
  onToggle,
  className,
}: {
  muted: boolean
  onToggle: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      className={className ?? 'btn-icon'}
      onClick={onToggle}
      aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
      title={muted ? 'Unmute sound effects' : 'Mute sound effects'}
    >
      {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
    </button>
  )
}
