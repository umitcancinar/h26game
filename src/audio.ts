export function createSound() {
  let context: AudioContext | undefined
  let main: GainNode | undefined
  let engine: OscillatorNode | undefined
  let engineGain: GainNode | undefined
  let enabled = true

  function unlock() {
    try {
      if (!context) {
        context = new AudioContext()
        main = context.createGain()
        main.gain.value = enabled ? 0.24 : 0
        main.connect(context.destination)
        engine = context.createOscillator()
        engine.type = 'triangle'
        engine.frequency.value = 39
        engineGain = context.createGain()
        engineGain.gain.value = 0
        engine.connect(engineGain).connect(main)
        engine.start()
      }
      if (context.state === 'suspended') void context.resume().catch(() => {})
    } catch {
      // Sound is optional on browsers that restrict Web Audio.
    }
  }

  function tone(from: number, to: number, duration: number, level: number, delay = 0, type: OscillatorType = 'sine') {
    if (!context || !main || !enabled) return
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = type
    const start = context.currentTime + delay
    oscillator.frequency.setValueAtTime(from, start)
    oscillator.frequency.exponentialRampToValueAtTime(to, start + duration)
    gain.gain.setValueAtTime(0.001, start)
    gain.gain.linearRampToValueAtTime(level, start + Math.min(0.03, duration / 3))
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
    oscillator.connect(gain).connect(main)
    oscillator.start(start)
    oscillator.stop(start + duration + 0.02)
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
  }

  return {
    unlock,
    toggle() {
      enabled = !enabled
      if (enabled) unlock()
      if (context && main) main.gain.setTargetAtTime(enabled ? 0.24 : 0, context.currentTime, 0.045)
      return enabled
    },
    speed(value: number, active: boolean) {
      if (!context || !engine || !engineGain) return
      engine.frequency.setTargetAtTime(39 + Math.min(value, 21) * 3, context.currentTime, 0.16)
      engineGain.gain.setTargetAtTime(active ? 0.036 + Math.min(value, 21) * 0.0019 : 0, context.currentTime, 0.11)
    },
    cue(name: 'board' | 'signal' | 'safe' | 'impact') {
      if (name === 'board') tone(580, 420, 0.19, 0.09)
      else if (name === 'signal') {
        tone(555, 395, 0.32, 0.13, 0, 'triangle')
        tone(555, 395, 0.32, 0.115, 0.38, 'triangle')
      } else if (name === 'safe') {
        tone(440, 440, 0.26, 0.12)
        tone(587, 587, 0.36, 0.10, 0.17)
      } else {
        tone(80, 26, 0.64, 0.57, 0, 'triangle')
        tone(167, 51, 0.59, 0.22, 0.08, 'sawtooth')
        tone(360, 92, 0.48, 0.085, 0.21, 'triangle')
      }
    },
  }
}
