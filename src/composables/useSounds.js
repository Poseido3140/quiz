let audioCtx = null

function getCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)()
  if (audioCtx.state === 'suspended') audioCtx.resume()
  return audioCtx
}

function tone(freq, duration, type = 'sine', volume = 0.25, delay = 0) {
  const c = getCtx()
  const t = c.currentTime + delay
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.connect(gain)
  gain.connect(c.destination)
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  gain.gain.setValueAtTime(volume, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration)
  osc.start(t)
  osc.stop(t + duration)
}

export function useSounds() {
  function playTick() {
    tone(440, 0.06, 'sine', 0.08)
  }

  function playUrgentTick() {
    tone(880, 0.1, 'sine', 0.2)
  }

  function playCorrect() {
    tone(523, 0.12, 'sine', 0.3)
    tone(659, 0.12, 'sine', 0.3, 0.13)
    tone(784, 0.35, 'sine', 0.3, 0.26)
  }

  function playWrong() {
    tone(300, 0.08, 'sawtooth', 0.2)
    tone(220, 0.35, 'sawtooth', 0.18, 0.09)
  }

  function playReveal() {
    const c = getCtx()
    const t = c.currentTime
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.connect(gain)
    gain.connect(c.destination)
    osc.type = 'sine'
    osc.frequency.setValueAtTime(180, t)
    osc.frequency.linearRampToValueAtTime(640, t + 0.25)
    gain.gain.setValueAtTime(0.18, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35)
    osc.start(t)
    osc.stop(t + 0.35)
  }

  function playStart() {
    tone(392, 0.1, 'sine', 0.3)
    tone(523, 0.1, 'sine', 0.3, 0.12)
    tone(659, 0.1, 'sine', 0.3, 0.24)
    tone(784, 0.4, 'sine', 0.3, 0.36)
  }

  function playEnd() {
    tone(523, 0.18, 'sine', 0.3)
    tone(659, 0.18, 'sine', 0.3, 0.2)
    tone(784, 0.18, 'sine', 0.3, 0.4)
    tone(1046, 0.6, 'sine', 0.3, 0.6)
  }

  return { playTick, playUrgentTick, playCorrect, playWrong, playReveal, playStart, playEnd }
}
