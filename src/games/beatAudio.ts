/**
 * BeatWeave audio engine: a 16-step loop station on the Web Audio API.
 * Every melodic voice is locked to the C major pentatonic scale (C, D, E, G, A),
 * so any mix of rows harmonises, whatever the room taps.
 *
 * Pattern row layout (each row is a 16-bit mask, bit N = step N):
 *   0 kick, 1 snare, 2 hi-hat, 3 cowbell,
 *   4 bass, 5 keys, 6 lead,
 *   7 scratch, 8 laser, 9 applause, 10 meow.
 */

export const BEAT_STEP_MS = 150
export const BEAT_STEPS = 16

export type BeatMachineOptions = {
  stepMs: number
  /** Returns the live 11-row pattern. Called on every scheduled step. */
  getRows: () => number[]
  /** Step index (0-15) the loop starts on, so every device starts on the same step. */
  startStep: number
}

/** C major pentatonic, one frequency list per octave. No other notes are allowed. */
const PENTA_BASS = [65.41, 73.42, 82.41, 98.0, 110.0] // C2 D2 E2 G2 A2
const PENTA_MID = [261.63, 293.66, 329.63, 392.0, 440.0] // C4 D4 E4 G4 A4
const PENTA_HIGH = [523.25, 587.33, 659.25, 783.99, 880.0] // C5 D5 E5 G5 A5

/** Fixed 16-step note choices, so every device in the room sounds identical. */
const BASS_DEGREES = [0, -1, -1, 3, 0, -1, 2, -1, 4, -1, 3, -1, 2, -1, 4, -1]
const KEY_DEGREES = [0, -1, -1, 2, -1, -1, 3, -1, 4, -1, -1, 1, -1, 3, -1, -1]
const LEAD_DEGREES = [4, -1, 2, 3, -1, 0, -1, 2, 4, 3, -1, 1, 2, -1, 0, -1]

const LOOKAHEAD_SECONDS = 0.12
const SCHEDULE_INTERVAL_MS = 25

type AudioWindow = Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext }

function audioConstructor(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined
  const win = window as AudioWindow
  return win.AudioContext ?? win.webkitAudioContext
}

export class BeatMachine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private compressor: DynamicsCompressorNode | null = null
  private analyser: AnalyserNode | null = null
  private delaySend: DelayNode | null = null
  private delayWet: GainNode | null = null
  private noiseBuffer: AudioBuffer | null = null
  private levelData: Uint8Array | null = null
  private timer: number | null = null
  private options: BeatMachineOptions | null = null
  private nextStepTime = 0
  private step = 0
  private isRunning = false
  private isMastered = false
  private peak = 0

  get available(): boolean {
    return Boolean(audioConstructor())
  }

  get running(): boolean {
    return this.isRunning
  }

  /** Creates or resumes the AudioContext. Call from a user gesture. */
  async unlock(): Promise<boolean> {
    const Ctor = audioConstructor()
    if (!Ctor) return false
    if (!this.ctx) {
      const ctx = new Ctor()
      const master = ctx.createGain()
      master.gain.value = 0.85
      const compressor = ctx.createDynamicsCompressor()
      compressor.threshold.value = -14
      compressor.knee.value = 24
      compressor.ratio.value = 4
      compressor.attack.value = 0.004
      compressor.release.value = 0.2
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 512
      analyser.smoothingTimeConstant = 0.72
      // The analyser taps the dry mix, so the visualizer follows the groove.
      master.connect(analyser)
      master.connect(compressor)
      compressor.connect(ctx.destination)
      const delay = ctx.createDelay(0.5)
      delay.delayTime.value = 0.22
      const feedback = ctx.createGain()
      feedback.gain.value = 0.2
      const wet = ctx.createGain()
      wet.gain.value = 0
      delay.connect(feedback)
      feedback.connect(delay)
      delay.connect(wet)
      wet.connect(master)
      const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate), ctx.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1
      this.ctx = ctx
      this.master = master
      this.compressor = compressor
      this.analyser = analyser
      this.delaySend = delay
      this.delayWet = wet
      this.noiseBuffer = buffer
    }
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume()
      } catch {
        return false
      }
    }
    return this.ctx.state === 'running'
  }

  start(options: BeatMachineOptions): void {
    if (!this.ctx || !this.master) return
    this.stop()
    this.options = options
    this.step = ((Math.floor(options.startStep) % BEAT_STEPS) + BEAT_STEPS) % BEAT_STEPS
    this.nextStepTime = this.ctx.currentTime + 0.06
    this.isRunning = true
    this.timer = window.setInterval(this.tick, SCHEDULE_INTERVAL_MS)
    this.tick()
  }

  stop(): void {
    if (this.timer !== null) window.clearInterval(this.timer)
    this.timer = null
    this.isRunning = false
    this.options = null
  }

  /** Encore mix: a little louder and brighter, with a delay send on keys and lead. */
  setMastered(on: boolean): void {
    this.isMastered = on
    const ctx = this.ctx
    if (!ctx) return
    this.master?.gain.setTargetAtTime(on ? 1 : 0.85, ctx.currentTime, 0.05)
    this.delayWet?.gain.setTargetAtTime(on ? 0.32 : 0, ctx.currentTime, 0.05)
  }

  /** Peak output level 0..1 for a visualizer. Call it from an animation frame. */
  level(): number {
    const analyser = this.analyser
    if (!analyser) return 0
    if (!this.levelData || this.levelData.length !== analyser.fftSize) {
      this.levelData = new Uint8Array(analyser.fftSize)
    }
    analyser.getByteTimeDomainData(this.levelData)
    let peak = 0
    for (let i = 0; i < this.levelData.length; i += 1) {
      const value = Math.abs(this.levelData[i] - 128) / 128
      if (value > peak) peak = value
    }
    this.peak = Math.min(1, peak * 1.7)
    return this.peak
  }

  dispose(): void {
    this.stop()
    this.delaySend?.disconnect()
    this.delayWet?.disconnect()
    this.analyser?.disconnect()
    this.master?.disconnect()
    this.compressor?.disconnect()
    const ctx = this.ctx
    this.ctx = null
    this.master = null
    this.compressor = null
    this.analyser = null
    this.delaySend = null
    this.delayWet = null
    this.noiseBuffer = null
    this.levelData = null
    this.peak = 0
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined)
  }

  // ---------------------------------------------------------------- scheduler

  private tick = (): void => {
    const ctx = this.ctx
    const options = this.options
    if (!ctx || !options) return
    const stepSeconds = Math.max(0.02, options.stepMs) / 1000
    // After a tab sleep the clock can jump. Start a fresh bar instead of a burst.
    if (this.nextStepTime < ctx.currentTime - LOOKAHEAD_SECONDS) this.nextStepTime = ctx.currentTime + 0.03
    while (this.nextStepTime < ctx.currentTime + LOOKAHEAD_SECONDS) {
      const at = Math.max(this.nextStepTime, ctx.currentTime + 0.005)
      const step = this.step
      this.scheduleStep(step, at, options.getRows())
      if (this.isMastered && step % 4 === 2) this.noiseHit(at, 7000, 0.8, 0.045, 0.045, 'highpass')
      this.step = (step + 1) % BEAT_STEPS
      this.nextStepTime += stepSeconds
    }
  }

  private scheduleStep(step: number, at: number, rows: number[]): void {
    const on = (row: number): boolean =>
      row >= 0 && row < rows.length && ((Math.trunc(rows[row]) >> step) & 1) === 1
    if (on(0)) this.tone(at, 'sine', 150, 48, 0.95, 0.28, 900)
    if (on(1)) {
      this.noiseHit(at, 1800, 0.9, 0.42, 0.16)
      this.tone(at, 'triangle', 190, 0, 0.2, 0.11)
    }
    if (on(2)) this.noiseHit(at, 7000, 0.8, 0.1, 0.045, 'highpass')
    if (on(3)) this.cowbell(at)
    if (on(4) && (BASS_DEGREES[step] ?? -1) >= 0) this.bass(at, PENTA_BASS[BASS_DEGREES[step]])
    if (on(5) && (KEY_DEGREES[step] ?? -1) >= 0) {
      const root = KEY_DEGREES[step]
      this.keys(at, [root, root + 2, root + 4].map((d) => PENTA_MID[((d % 5) + 5) % 5]))
    }
    if (on(6) && (LEAD_DEGREES[step] ?? -1) >= 0) this.lead(at, PENTA_HIGH[LEAD_DEGREES[step]])
    if (on(7)) this.noiseHit(at, 2400, 6, 0.26, 0.17, 'bandpass', 420)
    if (on(8)) this.tone(at, 'sine', 1800, 180, 0.2, 0.19)
    if (on(9)) this.noiseHit(at, 1500, 0.7, 0.16, 0.44)
    if (on(10)) this.meow(at)
  }

  // ------------------------------------------------------------------ helpers

  private shape(gain: GainNode, at: number, peak: number, attack: number, decay: number): void {
    const param = gain.gain
    param.setValueAtTime(0.0001, at)
    param.linearRampToValueAtTime(Math.max(0.0002, peak), at + attack)
    param.exponentialRampToValueAtTime(0.0001, at + attack + decay)
  }

  private oscillator(type: OscillatorType, freq: number, at: number, stopAt: number): OscillatorNode | null {
    const ctx = this.ctx
    if (!ctx) return null
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(freq, at)
    osc.start(at)
    osc.stop(stopAt)
    return osc
  }

  private noise(at: number, duration: number): AudioBufferSourceNode | null {
    const ctx = this.ctx
    const buffer = this.noiseBuffer
    if (!ctx || !buffer) return null
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.start(at)
    source.stop(at + duration)
    return source
  }

  private filter(type: BiquadFilterType, freq: number, q: number): BiquadFilterNode | null {
    const ctx = this.ctx
    if (!ctx) return null
    const node = ctx.createBiquadFilter()
    node.type = type
    node.frequency.value = freq
    node.Q.value = q
    return node
  }

  /** An envelope gain already wired to the master output. */
  private bus(): GainNode | null {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return null
    const gain = ctx.createGain()
    gain.connect(master)
    return gain
  }

  private noiseHit(
    at: number,
    freq: number,
    q: number,
    peak: number,
    decay: number,
    type: BiquadFilterType = 'bandpass',
    sweepTo = 0,
  ): void {
    const out = this.bus()
    const source = this.noise(at, decay + 0.1)
    const filter = this.filter(type, freq, q)
    if (!out || !source || !filter) return
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, at + decay)
    this.shape(out, at, peak, 0.003, decay)
    source.connect(filter)
    filter.connect(out)
  }

  private tone(
    at: number,
    type: OscillatorType,
    freq: number,
    endFreq: number,
    peak: number,
    decay: number,
    cutoff = 0,
  ): void {
    const out = this.bus()
    const osc = this.oscillator(type, freq, at, at + decay + 0.05)
    if (!out || !osc) return
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, at + decay * 0.75)
    const filter = cutoff ? this.filter('lowpass', cutoff, 0.7) : null
    this.shape(out, at, peak, 0.004, decay)
    if (filter) {
      osc.connect(filter)
      filter.connect(out)
    } else {
      osc.connect(out)
    }
  }

  // ------------------------------------------------------------------- voices

  private cowbell(at: number): void {
    const out = this.bus()
    const filter = this.filter('bandpass', 900, 2.2)
    if (!out || !filter) return
    this.shape(out, at, 0.16, 0.003, 0.13)
    this.oscillator('square', 540, at, at + 0.16)?.connect(filter)
    this.oscillator('square', 800, at, at + 0.16)?.connect(filter)
    filter.connect(out)
  }

  private bass(at: number, freq: number): void {
    const out = this.bus()
    const filter = this.filter('lowpass', 700, 0.8)
    const sub = this.bus()
    if (!out || !filter || !sub) return
    this.shape(out, at, 0.26, 0.008, 0.22)
    this.oscillator('sawtooth', freq, at, at + 0.3)?.connect(filter)
    filter.connect(out)
    this.shape(sub, at, 0.12, 0.01, 0.24)
    this.oscillator('sine', freq / 2, at, at + 0.3)?.connect(sub)
  }

  private keys(at: number, freqs: number[]): void {
    const out = this.bus()
    const filter = this.filter('lowpass', 2400, 0.6)
    if (!out || !filter) return
    this.shape(out, at, 0.15, 0.012, 0.34)
    filter.connect(out)
    if (this.delaySend) out.connect(this.delaySend)
    for (const freq of freqs) {
      this.oscillator('triangle', freq, at, at + 0.4)?.connect(filter)
      const shimmer = this.bus()
      if (shimmer) {
        this.shape(shimmer, at, 0.03, 0.01, 0.24)
        this.oscillator('sine', freq * 2, at, at + 0.3)?.connect(shimmer)
      }
    }
  }

  private lead(at: number, freq: number): void {
    const out = this.bus()
    const filter = this.filter('lowpass', 3200, 0.7)
    if (!out || !filter) return
    this.shape(out, at, 0.28, 0.004, 0.24)
    this.oscillator('triangle', freq, at, at + 0.3)?.connect(filter)
    this.oscillator('sine', freq * 2, at, at + 0.18)?.connect(filter)
    filter.connect(out)
    if (this.delaySend) out.connect(this.delaySend)
  }

  private meow(at: number): void {
    const out = this.bus()
    const filter = this.filter('lowpass', 1600, 1.2)
    const osc = this.oscillator('triangle', 520, at, at + 0.38)
    if (!out || !filter || !osc) return
    osc.frequency.exponentialRampToValueAtTime(780, at + 0.12)
    osc.frequency.exponentialRampToValueAtTime(420, at + 0.34)
    this.shape(out, at, 0.18, 0.02, 0.33)
    osc.connect(filter)
    filter.connect(out)
  }
}
