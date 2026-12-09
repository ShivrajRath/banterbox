type ToneName = 'join' | 'tick' | 'lock' | 'reveal' | 'click' | 'error' | 'star' | 'vote' | 'whoosh'

class AudioSynth {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private muted = false

  setMuted(muted: boolean): void {
    this.muted = muted
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.02)
    }
  }

  get mutedValue(): boolean {
    return this.muted
  }

  unlock(): void {
    if (typeof window === 'undefined') return
    if (!this.ctx) {
      const AudioCtor = window.AudioContext
      if (!AudioCtor) return
      this.ctx = new AudioCtor()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.muted ? 0 : 0.9
      this.master.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
  }

  private tone(opts: {
    freq: number
    at: number
    duration: number
    type?: OscillatorType
    gain?: number
    endFreq?: number
  }): void {
    if (!this.ctx || !this.master || this.muted) return
    const { freq, at, duration, type = 'sine', gain = 0.08, endFreq } = opts
    const start = this.ctx.currentTime + at
    const osc = this.ctx.createOscillator()
    const env = this.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, start)
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), start + duration)
    env.gain.setValueAtTime(0.0001, start)
    env.gain.exponentialRampToValueAtTime(gain, start + 0.012)
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    osc.connect(env)
    env.connect(this.master)
    osc.start(start)
    osc.stop(start + duration + 0.03)
  }

  play(name: ToneName): void {
    if (!this.ctx || this.muted) return
    switch (name) {
      case 'join':
        this.tone({ freq: 523.25, at: 0, duration: 0.16, type: 'sine', gain: 0.09 })
        this.tone({ freq: 659.25, at: 0.08, duration: 0.18, type: 'sine', gain: 0.08 })
        this.tone({ freq: 783.99, at: 0.16, duration: 0.26, type: 'sine', gain: 0.07 })
        break
      case 'tick':
        this.tone({ freq: 880, at: 0, duration: 0.05, type: 'square', gain: 0.035 })
        break
      case 'lock':
        this.tone({ freq: 300, at: 0, duration: 0.09, type: 'triangle', gain: 0.1, endFreq: 620 })
        this.tone({ freq: 740, at: 0.05, duration: 0.08, type: 'sine', gain: 0.05 })
        break
      case 'reveal':
        this.tone({ freq: 523.25, at: 0, duration: 0.22, type: 'triangle', gain: 0.08 })
        this.tone({ freq: 659.25, at: 0.1, duration: 0.22, type: 'triangle', gain: 0.08 })
        this.tone({ freq: 783.99, at: 0.2, duration: 0.26, type: 'triangle', gain: 0.08 })
        this.tone({ freq: 1046.5, at: 0.3, duration: 0.5, type: 'triangle', gain: 0.09 })
        this.tone({ freq: 261.63, at: 0.3, duration: 0.55, type: 'sine', gain: 0.05 })
        break
      case 'click':
        this.tone({ freq: 640, at: 0, duration: 0.035, type: 'sine', gain: 0.04 })
        break
      case 'error':
        this.tone({ freq: 190, at: 0, duration: 0.16, type: 'sawtooth', gain: 0.05, endFreq: 130 })
        break
      case 'star':
        this.tone({ freq: 1174.66, at: 0, duration: 0.12, type: 'sine', gain: 0.06 })
        this.tone({ freq: 1567.98, at: 0.06, duration: 0.22, type: 'sine', gain: 0.05 })
        break
      case 'vote':
        this.tone({ freq: 440, at: 0, duration: 0.06, type: 'triangle', gain: 0.06 })
        this.tone({ freq: 554.37, at: 0.06, duration: 0.09, type: 'triangle', gain: 0.05 })
        break
      case 'whoosh':
        this.tone({ freq: 1100, at: 0, duration: 0.22, type: 'sine', gain: 0.04, endFreq: 220 })
        break
    }
  }
}

export const sfx = new AudioSynth()
export type { ToneName }
