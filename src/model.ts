import { classifyOccupancy, CONFIRM_DWELL, measureWheelLoads } from './occupancy.ts'

export type CameraView = 'bus' | 'passenger' | 'outside' | 'train'
export type Phase = 'boarding' | 'drive' | 'decision' | 'approach' | 'stopped' | 'impact' | 'crashed' | 'arrived'
export type Control = { gas: boolean; brake: boolean; steer: number }

export const START = 104
export const FINISH = -77
export const PASSENGERS = 4
export const BOARDING_TIME = 5.9
const STALL = 0
const TRAIN_START = -204.9
export const CONTACT_X = -4.9
const TRAIN_SPEED = 16
const BRAKE_DECEL = 1.8
const REACTION = 1.15
const BUS_AXLES = [[2.8, 3200], [-2.45, 5400]] as const
const IMPACT_TIME = 2.3

export type ApproachLevel = 'approach' | 'caution' | 'critical'
export const approachColors = { approach: '#ffe36b', caution: '#ffa34f', critical: '#ff555c' }

export const STOPS = [
  { z: START, title: 'Öğrenci yurdu', details: 'Yolcuları bekle' },
  { z: 54, title: 'Şehir rampası', details: 'Hızı dengede tut' },
  { z: STALL, title: 'Hemzemin geçit', details: 'HEMZKOM kararı' },
  { z: FINISH, title: 'Yerleşke yurdu', details: 'Seferi tamamla' },
] as const

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const mix = (from: number, to: number, progress: number) => from + (to - from) * progress
export const ease = (progress: number) => {
  const t = clamp(progress, 0, 1)
  return t * t * (3 - 2 * t)
}

export function makeRun() {
  return {
    phase: 'boarding' as Phase,
    elapsed: 0,
    clock: 0,
    boarded: 0,
    speed: 0,
    x: 2,
    z: START,
    steering: 0,
    distance: 0,
    trainX: TRAIN_START,
    trainSpeed: 0,
    hemzkom: null as boolean | null,
    confirmationElapsed: 0,
    receivedAt: null as number | null,
    braking: false,
    comfort: 100,
    checkpoints: 0,
    slide: 0,
  }
}

export type Run = ReturnType<typeof makeRun>

export function stoppingEstimate(run: Run) {
  if (run.phase !== 'approach' || run.trainSpeed <= 0) return null
  const speed = run.trainSpeed
  const remaining = Math.max(0, CONTACT_X - run.trainX)
  const required = speed * (run.braking ? 0 : REACTION) + speed ** 2 / (2 * BRAKE_DECEL)
  const reserve = remaining - required
  const level: ApproachLevel = reserve <= 0 ? 'critical' : reserve <= speed * 4 ? 'caution' : 'approach'
  return { remaining, required, level }
}

function enter(run: Run, phase: Phase) {
  run.phase = phase
  run.elapsed = 0
}

export function decide(run: Run, enabled: boolean) {
  if (run.phase !== 'decision') return
  run.hemzkom = enabled
  run.trainX = TRAIN_START
  run.trainSpeed = TRAIN_SPEED
  enter(run, 'approach')
}

export function replayDecision(run: Run) {
  Object.assign(run, {
    z: STALL, x: 2, speed: 0, steering: 0, trainX: TRAIN_START, trainSpeed: 0,
    slide: 0, hemzkom: null, confirmationElapsed: 0, receivedAt: null, braking: false,
    checkpoints: Math.min(2, run.checkpoints),
  })
  enter(run, 'decision')
}

export function resumeRun(run: Run) {
  if (run.phase === 'stopped') enter(run, 'drive')
}

function drive(run: Run, dt: number, control: Control, assisted: boolean) {
  const gas = control.gas || assisted && !control.brake
  const limit = assisted && !control.gas ? 10.8 : 17
  const accel = control.brake ? -7.6 : gas && run.speed < limit ? 4.7 : -1.18
  const previousSpeed = run.speed
  run.speed = clamp(run.speed + accel * dt, 0, limit + 1.1)
  run.steering = mix(run.steering, control.steer, 1 - Math.exp(-dt * 6))
  run.x = clamp(run.x + run.steering * run.speed * dt * 0.35, -3.65, 3.65)
  const distance = (previousSpeed + run.speed) * dt * 0.5
  run.distance += distance
  const previousZ = run.z
  run.z -= distance
  const pressure = (run.speed > 11.2 ? 3.7 : 0) + (control.brake && previousSpeed > 7 ? 5.8 : 0) +
    (run.speed > 6 ? Math.abs(run.steering) * 3.1 : 0)
  run.comfort = clamp(run.comfort - pressure * dt, 0, 100)
  if (previousZ > STOPS[1].z && run.z <= STOPS[1].z) run.checkpoints = 1
  if (run.hemzkom === null && run.z < 13) {
    run.speed = Math.min(run.speed, 3 + 0.62 * Math.max(0, run.z))
    run.x = mix(run.x, 2, 1 - Math.exp(-dt * 4))
  }
  if (run.hemzkom === null && run.z <= STALL) {
    run.z = STALL
    run.x = 2
    run.speed = 0
    run.checkpoints = 2
    enter(run, 'decision')
  } else if (run.hemzkom === true && run.z <= FINISH) {
    run.z = FINISH
    run.speed = 0
    run.checkpoints = 3
    enter(run, 'arrived')
  }
}

export function advance(run: Run, dt: number, control: Control, assisted = false) {
  if (run.phase === 'boarding') {
    run.elapsed += dt
    run.boarded = clamp(Math.floor((run.elapsed - 2.15) / 0.82) + 1, 0, PASSENGERS)
    if (run.elapsed >= BOARDING_TIME) enter(run, 'drive')
  } else if (run.phase === 'drive') {
    run.clock += dt
    drive(run, dt, control, assisted)
  } else if (run.phase === 'approach') {
    run.elapsed += dt
    if (run.hemzkom && run.receivedAt === null) {
      const lidarHit = Math.abs(run.z) <= 2.3 + 5.25
      const prediction = classifyOccupancy(lidarHit, measureWheelLoads(-run.z, BUS_AXLES))
      const observed = prediction === 'occupied' ? run.confirmationElapsed + dt : 0
      run.confirmationElapsed = Math.min(CONFIRM_DWELL, observed)
      if (observed >= CONFIRM_DWELL - 1e-9) {
        run.confirmationElapsed = CONFIRM_DWELL
        run.receivedAt = run.elapsed - observed + CONFIRM_DWELL
      }
    }
    const brakeAt = run.receivedAt === null ? run.elapsed : run.receivedAt + REACTION
    const brakingTime = clamp(run.elapsed - brakeAt, 0, TRAIN_SPEED / BRAKE_DECEL)
    run.trainX = TRAIN_START + TRAIN_SPEED * (Math.min(run.elapsed, brakeAt) + brakingTime) -
      0.5 * BRAKE_DECEL * brakingTime ** 2
    run.trainSpeed = brakingTime >= TRAIN_SPEED / BRAKE_DECEL ? 0 : TRAIN_SPEED - BRAKE_DECEL * brakingTime
    run.braking = brakingTime > 0 && run.trainSpeed > 0
    if (run.trainX >= CONTACT_X) {
      run.trainX = CONTACT_X
      enter(run, 'impact')
    } else if (run.trainSpeed === 0) {
      enter(run, 'stopped')
    }
  } else if (run.phase === 'impact') {
    run.elapsed += dt
    const t = clamp(run.elapsed / IMPACT_TIME, 0, 1)
    run.slide = 1 - (1 - t) ** 2.3
    run.trainX = CONTACT_X + 9.6 * run.slide
    run.trainSpeed *= Math.exp(-dt * 3)
    if (t === 1) {
      run.trainSpeed = 0
      enter(run, 'crashed')
    }
  }
}

export function scoreRun(run: Run) {
  return Math.round(run.comfort * 5) + run.checkpoints * 100 + Math.max(0, 200 - Math.floor(run.clock * 4))
}
