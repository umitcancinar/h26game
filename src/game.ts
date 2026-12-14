import * as T from 'three'
import { advance, approachColors, decide, makeRun, replayDecision, resumeRun, stoppingEstimate, type ApproachLevel, type CameraView, type Control, type Run } from './model'
import { seeded } from './mesh'
import { createBus, createTrain } from './vehicles'
import { createWorld } from './world'

const clamp = T.MathUtils.clamp
const zero: Control = { gas: false, brake: false, steer: 0 }

function approachRails(scene: T.Scene) {
  const group = new T.Group()
  scene.add(group)
  group.visible = false
  const surface = new T.PlaneGeometry()
  const line = new T.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false })
  const wash = line.clone()
  wash.opacity = 0.22
  function add(z: number, width: number, material: T.MeshBasicMaterial) {
    const mesh = new T.Mesh(surface, material)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(0, 0.306, z)
    mesh.scale.y = width
    group.add(mesh)
    return mesh
  }
  const strips = [add(0, 1.8, wash), add(-0.88, 0.14, line), add(0.88, 0.14, line)]
  const limit = add(0, 1.88, line)
  limit.scale.x = 0.45
  limit.position.y += 0.006
  let level: ApproachLevel | undefined
  return (estimate: ReturnType<typeof stoppingEstimate>) => {
    group.visible = Boolean(estimate && estimate.remaining > 0)
    if (!estimate || !group.visible) return
    if (estimate.level !== level) {
      level = estimate.level
      line.color.set(approachColors[level])
      wash.color.copy(line.color)
    }
    for (const mesh of strips) {
      mesh.position.x = -estimate.remaining / 2
      mesh.scale.x = estimate.remaining
    }
    limit.visible = estimate.required < estimate.remaining
    limit.position.x = -estimate.required
  }
}

function impactParticles(scene: T.Scene) {
  const count = 36
  const buffer = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
  const colors = new T.BufferAttribute(new Float32Array(count * 3), 3)
  const palette = new T.Color()
  const rand = seeded(269)
  const directions = Array.from({ length: count }, (_, i) => {
    palette.set(i % 4 ? '#ffd18b' : '#b8dbec')
    colors.setXYZ(i, palette.r, palette.g, palette.b)
    return { x: (rand() - 0.12) * 7.3, y: 1 + rand() * 4, z: (rand() - 0.5) * 7.5 }
  })
  const geometry = new T.BufferGeometry().setAttribute('position', buffer).setAttribute('color', colors)
  const material = new T.PointsMaterial({ vertexColors: true, size: 0.073, transparent: true, depthWrite: false })
  const points = new T.Points(geometry, material)
  points.frustumCulled = false
  points.visible = false
  scene.add(points)
  return (run: Run, reduced: boolean) => {
    const time = run.elapsed
    points.visible = !reduced && run.phase === 'impact' && time < 1.27
    if (!points.visible) return
    directions.forEach((velocity, index) => {
      const t = Math.max(0, time - index % 5 * 0.027)
      buffer.setXYZ(index, 0.7 + velocity.x * t + run.slide * 2.4, Math.max(0.15, 0.52 + velocity.y * t - 4.1 * t * t), velocity.z * t)
    })
    buffer.needsUpdate = true
    material.opacity = 0.88 * (1 - time / 1.3)
  }
}

export function createGame(
  host: HTMLElement, settings: {
    readControls: () => Control
    update: (run: Run, view: CameraView) => void
    phaseChanged: (run: Run, prior: Run['phase']) => void
    lostContext: () => void
  },
) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
  const smaller = matchMedia('(pointer: coarse)').matches || window.innerWidth < 700
  const quality = Math.min(devicePixelRatio || 1, smaller ? 1.18 : 1.55)
  renderer.setPixelRatio(quality)
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.09
  renderer.setClearColor('#283548')
  const canvas = renderer.domElement
  canvas.setAttribute('aria-label', 'Erzincan kampüs ringi 3B sahnesi')
  host.replaceChildren(canvas)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(52, 1, 0.075, 760)
  const railway = createWorld(scene)
  const bus = createBus(scene)
  const train = createTrain(scene)
  const updateApproach = approachRails(scene)
  const particles = impactParticles(scene)
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  const eye = new T.Vector3()
  const aim = new T.Vector3()
  const currentAim = new T.Vector3()
  let run = makeRun()
  let cameraView: CameraView = 'outside'
  let cameraMoved = true
  let paused = false
  let active = false
  let assisted = false
  let last = 0
  let refresh = 0
  let gate = 0
  let yaw = 0
  let pitch = 0
  let phase = run.phase
  let renderInterval = 0
  let slowFrames = 0
  let fasterScale = quality
  let renderTime = 0

  function size() {
    const { clientWidth: width, clientHeight: height } = host
    if (!width || !height) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    cameraMoved = true
  }
  const observer = new ResizeObserver(size)
  observer.observe(host)
  size()
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    settings.lostContext()
    active = false
  })
  canvas.addEventListener('webglcontextrestored', () => start())

  function setView(view: CameraView) {
    if (cameraView === view) return
    cameraView = view
    yaw = pitch = 0
    cameraMoved = true
    settings.update(run, cameraView)
  }

  function shot(dt: number) {
    const cinematic = run.phase === 'approach' || run.phase === 'impact' || run.phase === 'crashed' || run.phase === 'decision' || run.phase === 'stopped'
    const landscape = camera.aspect >= 1
    const fields = {
      outside: landscape ? 48 : 65,
      bus: landscape ? 57 : 70,
      passenger: landscape ? 60 : 70,
      train: landscape ? 57 : 71,
    }
    const field = fields[cameraView]
    if (field !== camera.fov) {
      camera.fov = field
      camera.updateProjectionMatrix()
    }
    if (cameraView === 'outside') {
      if (cinematic) {
        aim.set(0.18 + run.slide * 6.2, 1.65, -0.65)
        eye.set(12.0 + run.slide * 4.9, 6.2, 13.2 - run.slide * 4)
      } else if (run.phase === 'boarding') {
        aim.set(landscape ? 6.8 : 5.0, 3.20, run.z - 0.25)
        eye.set(4.25, 5.15, run.z - 19.4)
      } else {
        aim.set(run.x * 0.6, 1.67, run.z - 5.9)
        eye.set(run.x + 6.2, 4.89, run.z + 10.8)
      }
      const x = eye.x - aim.x, z = eye.z - aim.z
      eye.set(aim.x + Math.cos(yaw) * x - Math.sin(yaw) * z, eye.y + pitch * 6, aim.z + Math.sin(yaw) * x + Math.cos(yaw) * z)
    } else if (cameraView === 'bus' || cameraView === 'passenger') {
      if (cameraView === 'bus') {
        eye.set(landscape ? -0.68 : -0.55, landscape ? 2.33 : 2.31, landscape ? -1.65 : -1.55)
        aim.set(-0.66 + Math.sin(yaw) * 23, 0.04 + pitch * 13, -Math.cos(yaw) * 25)
      } else {
        eye.set(landscape ? 0.64 : 0.51, 2.04, landscape ? 2.89 : 3.01)
        aim.set(-0.39 + Math.sin(yaw) * 10, 1.61 + pitch * 7, -Math.cos(yaw) * 7.5)
      }
      bus.root.updateWorldMatrix(true, false)
      eye.applyMatrix4(bus.root.matrixWorld)
      aim.applyMatrix4(bus.root.matrixWorld)
    } else {
      eye.set(landscape ? -0.47 : -0.18, 2.48, landscape ? -2.70 : -2.40)
      aim.set(-0.29 + Math.sin(yaw) * 29, -1.64 + pitch * 20, -Math.cos(yaw) * 43)
      train.root.updateWorldMatrix(true, false)
      eye.applyMatrix4(train.root.matrixWorld)
      aim.applyMatrix4(train.root.matrixWorld)
    }
    const blend = cameraMoved || reducedMotion ? 1 : 1 - Math.exp(-dt * (cameraView === 'outside' ? 8 : 18))
    camera.position.lerp(eye, blend)
    currentAim.lerp(aim, blend)
    camera.lookAt(currentAim)
    cameraMoved = false
  }

  function onPhase() {
    const prior = phase
    phase = run.phase
    if (phase === 'decision') setView('outside')
    if (prior === 'boarding' || phase === 'boarding') cameraMoved = true
    settings.phaseChanged(run, prior)
  }

  function frame(now: number) {
    if (!active || document.hidden) {
      last = 0
      renderTime = 0
      return
    }
    const measured = last ? now - last : 16
    const dt = Math.min(0.045, measured / 1000)
    last = now
    const driving = !paused && run.phase === 'drive'
    const control = driving ? settings.readControls() : zero
    if (!paused) advance(run, dt, control, assisted)
    if (phase !== run.phase) onPhase()
    refresh += dt
    if (refresh > 0.085) {
      settings.update(run, cameraView)
      refresh = 0
    }
    if (paused && !cameraMoved) return
    const crossingActive = ['decision', 'approach', 'impact', 'crashed'].includes(run.phase)
    gate += ((crossingActive ? 1 : 0) - gate) * (1 - Math.exp(-dt * 3))
    renderInterval += dt
    railway.update(gate, renderInterval)
    updateApproach(stoppingEstimate(run))
    bus.update(run, paused ? 0 : dt, cameraView, {
      gas: driving && (control.gas || assisted) && !control.brake,
      brake: driving && control.brake,
    })
    train.update(run, cameraView === 'train')
    particles(run, reducedMotion)
    shot(dt)
    renderer.render(scene, camera)
    if (run.phase === 'drive' || run.phase === 'approach') {
      if (measured > 26) slowFrames++
      renderTime += dt
      if (renderTime > 4) {
        if (slowFrames > 74 && fasterScale > 0.8) {
          fasterScale = Math.max(0.8, fasterScale - 0.14)
          renderer.setPixelRatio(fasterScale)
          size()
        }
        slowFrames = renderTime = 0
      }
    }
  }
  renderer.setAnimationLoop(frame)

  function start() {
    run = makeRun()
    phase = run.phase
    gate = 0
    cameraView = 'outside'
    active = true
    paused = false
    assisted = false
    last = 0
    cameraMoved = true
    yaw = pitch = 0
    settings.update(run, cameraView)
  }

  return {
    start,
    setView,
    view: () => cameraView,
    run: () => run,
    stop() { active = false; last = 0 },
    pause(value: boolean) { paused = value; last = 0; cameraMoved = true },
    assist(value: boolean) { assisted = value },
    decide(enabled: boolean) { decide(run, enabled); settings.update(run, cameraView) },
    replay() { replayDecision(run); setView('outside'); settings.update(run, cameraView) },
    resume() { resumeRun(run); settings.update(run, cameraView) },
    center() { yaw = pitch = 0; cameraMoved = true },
    look(dx: number, dy: number) {
      yaw = clamp(yaw - dx * 0.004, -1.35, 1.35)
      pitch = clamp(pitch - dy * 0.005, -0.61, 0.75)
      if (paused) cameraMoved = true
    },
  }
}
