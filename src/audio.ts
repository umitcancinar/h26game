import type { CameraView, Run } from './model'

type Cue = 'door-open' | 'door-close' | 'board' | 'stall' | 'signal' | 'safe' | 'impact'

const outputLevel = 0.74

export function createSound(onPlaybackChange: (playing: boolean) => void) {
  const audioSession = (navigator as Navigator & {
    audioSession?: { type: 'auto' | 'playback' }
  }).audioSession
  let context: AudioContext | undefined
  let master: GainNode | undefined
  let noise: AudioBuffer | undefined
  let layers: ReturnType<typeof prepareLayers> | undefined
  let enabled = true
  let lastHorn = false
  let nextBell = 0
  let nextWheel = 0

  function isPlaying() {
    return enabled && context?.state === 'running'
  }

  function reportPlayback() {
    onPlaybackChange(isPlaying())
  }

  function useAudioSession(type: 'auto' | 'playback') {
    if (!audioSession || audioSession.type === type) return
    try {
      audioSession.type = type
    } catch {
      // Keep using the browser's default session if it rejects the override.
    }
  }

  function prepareLayers(ctx: AudioContext, output: GainNode, buffer: AudioBuffer) {
    function motor(type: OscillatorType) {
      const wave = ctx.createOscillator()
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 168
      filter.Q.value = 0.33
      const gain = ctx.createGain()
      gain.gain.value = 0
      wave.type = type
      wave.frequency.value = 44
      wave.connect(filter).connect(gain).connect(output)
      wave.start()
      return { wave, filter, gain }
    }
    function air(type: BiquadFilterType, frequency: number) {
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      const filter = ctx.createBiquadFilter()
      filter.type = type
      filter.frequency.value = frequency
      filter.Q.value = 0.45
      const gain = ctx.createGain()
      gain.gain.value = 0
      source.connect(filter).connect(gain).connect(output)
      source.start()
      return { filter, gain }
    }
    return { motor: motor('sawtooth'), hum: motor('triangle'), wind: air('lowpass', 560), rails: air('bandpass', 310) }
  }

  function unlock() {
    if (!enabled || document.hidden) return
    try {
      // The running game is media playback on iOS, including when the ringer is silent.
      useAudioSession('playback')
      if (!context || context.state === 'closed') {
        context = new AudioContext()
        const compressor = context.createDynamicsCompressor()
        compressor.threshold.value = -16
        compressor.ratio.value = 5
        compressor.attack.value = 0.01
        compressor.release.value = 0.16
        master = context.createGain()
        master.gain.value = outputLevel
        master.connect(compressor).connect(context.destination)
        noise = context.createBuffer(1, Math.round(context.sampleRate * 1.6), context.sampleRate)
        const channel = noise.getChannelData(0)
        let seed = 2631
        for (let i = 0; i < channel.length; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
          channel[i] = (seed / 4294967296 - 0.5) * 1.8
        }
        layers = prepareLayers(context, master, noise)
        context.addEventListener('statechange', reportPlayback)
      }
      if (context.state !== 'running') void context.resume().then(reportPlayback, reportPlayback)
      reportPlayback()
    } catch {
      reportPlayback()
    }
  }

  function envelope(gain: GainNode, start: number, duration: number, level: number, attack = 0.028) {
    gain.gain.setValueAtTime(0.001, start)
    gain.gain.linearRampToValueAtTime(level, start + Math.min(attack, duration * 0.25))
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
  }

  function tone(from: number, to: number, duration: number, level: number, delay = 0, type: OscillatorType = 'sine') {
    if (!context || !master || !enabled || context.state !== 'running') return
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = type
    const start = context.currentTime + delay
    oscillator.frequency.setValueAtTime(from, start)
    oscillator.frequency.exponentialRampToValueAtTime(to, start + duration)
    envelope(gain, start, duration, level)
    oscillator.connect(gain).connect(master)
    oscillator.start(start)
    oscillator.stop(start + duration + 0.02)
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
  }

  function burst(frequency: number, duration: number, level: number, delay = 0, type: BiquadFilterType = 'bandpass') {
    if (!context || !master || !noise || !enabled || context.state !== 'running') return
    const source = context.createBufferSource()
    source.buffer = noise
    const filter = context.createBiquadFilter()
    filter.type = type
    filter.frequency.value = frequency
    filter.Q.value = 0.7
    const gain = context.createGain()
    const start = context.currentTime + delay
    envelope(gain, start, duration, level, 0.035)
    source.connect(filter).connect(gain).connect(master)
    source.start(start)
    source.stop(start + duration + 0.02)
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect() }
  }

  function silence() {
    if (!context || !layers) return
    const time = context.currentTime
    for (const layer of Object.values(layers)) layer.gain.gain.setTargetAtTime(0, time, 0.075)
  }

  function update(run: Run, view: CameraView, active: boolean) {
    if (!context || !layers) return
    if (!active || !enabled) return silence()
    if (context.state !== 'running') return
    const time = context.currentTime
    const bus = view === 'bus' || view === 'passenger'
    const train = view === 'train'
    const engineRunning = run.phase === 'boarding' || run.phase === 'drive' || run.phase === 'arrived'
    const proximity = 1 / (1 + Math.abs(run.trainX - run.x) / 34)
    const rolling = Math.min(1, run.trainSpeed / 24) * (train ? 1 : proximity)
    const engine = engineRunning ? (0.044 + Math.min(run.speed, 22) * 0.0031) * (bus ? 1 : train ? 0.06 : 0.54) : 0
    layers.motor.wave.frequency.setTargetAtTime(36 + run.speed * 4.22, time, 0.115)
    layers.motor.filter.frequency.setTargetAtTime((bus ? 295 : 238) + run.speed * 12, time, 0.16)
    layers.motor.gain.gain.setTargetAtTime(engine * 0.71, time, 0.14)
    layers.hum.wave.frequency.setTargetAtTime(50 + run.speed * 5.2 + rolling * 8, time, 0.15)
    layers.hum.gain.gain.setTargetAtTime(engine * 0.65 + rolling * 0.035, time, 0.16)
    layers.wind.filter.frequency.setTargetAtTime(420 + run.speed * 34, time, 0.18)
    layers.wind.gain.gain.setTargetAtTime((bus ? 0.016 : 0.033) + run.speed * 0.0012, time, 0.18)
    layers.rails.filter.frequency.setTargetAtTime(117 + run.trainSpeed * 13, time, 0.18)
    layers.rails.gain.gain.setTargetAtTime(rolling * 0.19, time, 0.14)

    const warning = run.phase === 'approach' || run.phase === 'impact'
    if (!warning) {
      lastHorn = false
      nextBell = time
    } else {
      if (time >= nextBell) {
        tone(780, 781, 0.32, train ? 0.044 : 0.12, 0, 'triangle')
        tone(1187, 1185, 0.19, 0.047)
        nextBell = time + 0.69
      }
      if (!lastHorn && run.trainX > -74 && run.trainSpeed > 8) {
        const level = train ? 0.086 : 0.052
        tone(218, 213, 0.74, level, 0, 'triangle')
        tone(278, 271, 0.78, level, 0.016, 'triangle')
        tone(351, 347, 0.65, level * 0.65, 0.034, 'triangle')
        lastHorn = true
      }
    }
    if (rolling > 0.11 && time > nextWheel) {
      burst(485, 0.075, rolling * 0.19)
      tone(112, 77, 0.075, rolling * 0.047, 0, 'triangle')
      nextWheel = time + Math.max(0.11, 0.38 - 0.009 * run.trainSpeed)
    }
  }

  return {
    unlock,
    toggle() {
      enabled = !isPlaying()
      if (enabled) unlock()
      else useAudioSession('auto')
      if (context && master) master.gain.setTargetAtTime(enabled ? outputLevel : 0, context.currentTime, 0.04)
      reportPlayback()
    },
    leave() {
      silence()
      useAudioSession('auto')
    },
    update,
    cue(name: Cue) {
      switch (name) {
        case 'door-open':
          burst(780, 0.43, 0.32)
          tone(104, 168, 0.23, 0.12, 0.054, 'triangle')
          break
        case 'door-close':
          burst(580, 0.29, 0.32)
          burst(145, 0.16, 0.29, 0.21)
          break
        case 'board':
          burst(415, 0.12, 0.19)
          burst(695, 0.07, 0.16, 0.13)
          tone(545, 510, 0.11, 0.095, 0.16)
          break
        case 'stall':
          tone(124, 44, 0.38, 0.18, 0, 'triangle')
          burst(160, 0.26, 0.19, 0.05)
          break
        case 'signal':
          tone(612, 683, 0.16, 0.18, 0.08, 'triangle')
          tone(834, 841, 0.23, 0.13, 0.25, 'triangle')
          break
        case 'safe':
          tone(440, 440, 0.25, 0.15)
          tone(554, 554, 0.28, 0.14, 0.15)
          tone(659, 659, 0.4, 0.12, 0.28)
          break
        case 'impact':
          burst(215, 0.63, 0.65, 0, 'lowpass')
          burst(1540, 0.41, 0.36, 0.14)
          tone(83, 27, 0.69, 0.35, 0, 'triangle')
          tone(320, 94, 0.33, 0.13, 0.24, 'sawtooth')
          break
      }
    },
  }
}
