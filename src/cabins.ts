import * as T from 'three'
import { attachBatch, box, canvasMap, glow, paint, rod, rounded } from './mesh'
import type { Control, Run } from './model'

const rubber = paint('#20232b', 0.03, 0.92)
const graphite = paint('#252b36', 0.10, 0.72)
const dashTop = paint('#3c4452', 0.12, 0.61)
const trainBlue = paint('#354d68', 0.19, 0.62)
const metal = paint('#918b81', 0.54, 0.39)
const gold = paint('#b58758', 0.34, 0.46)
const tread = paint('#3d424a', 0.08, 0.87)
const red = glow('#ed8e6e')
const green = glow('#9bc9ae')
const warmLamp = glow('#ffe1b0')
const paleLamp = glow('#d1deed')
const busLining = new T.MeshStandardMaterial({ color: '#737579', emissive: '#36404d', emissiveIntensity: 0.45, roughness: 0.85 })

type Vec3 = [number, number, number]

function bar(parent: T.Group, material: T.Material, a: Vec3, b: Vec3, radius: number) {
  return rod(parent, material, new T.Vector3(...a), new T.Vector3(...b), radius)
}

function aCircle(parent: T.Group, material: T.Material, x: number, y: number, z: number, radius: number, depth: number) {
  const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius, depth, 16), material)
  mesh.rotation.x = Math.PI / 2
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

function vent(parent: T.Group, x: number, y: number, z: number, width: number) {
  rounded(parent, rubber, x, y, z, width, 0.105, 0.048, 0.024)
  for (let j = -1; j <= 1; j++)
    box(parent, metal, x, y + j * 0.023, z + 0.025, width * 0.72, 0.008, 0.012)
}

function panel(
  parent: T.Group, x: number, y: number, z: number, w: number, h: number, pitch = -0.12,
) {
  const pod = new T.Group()
  pod.position.set(x, y, z)
  pod.rotation.x = pitch
  parent.add(pod)
  rounded(pod, rubber, 0, 0, -0.025, w + 0.073, h + 0.065, 0.074, 0.038)
  const texture = canvasMap(384, 192, () => {})
  const surface = texture.image as HTMLCanvasElement
  const ctx = surface.getContext('2d')!
  const glass = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: texture }))
  glass.position.z = 0.015
  pod.add(glass)
  return { ctx, texture }
}

function drawDial(ctx: CanvasRenderingContext2D, x: number, y: number, fraction: number, accent: string) {
  const start = Math.PI * 0.76
  const end = Math.PI * 2.24
  ctx.lineWidth = 4
  ctx.strokeStyle = '#253b46'
  ctx.beginPath()
  ctx.arc(x, y, 46, start, end)
  ctx.stroke()
  for (let i = 0; i <= 8; i++) {
    const angle = start + (end - start) * i / 8
    ctx.strokeStyle = i % 2 === 0 ? '#8ba3ae' : '#4b626d'
    ctx.lineWidth = i % 2 === 0 ? 2 : 1
    ctx.beginPath()
    ctx.moveTo(x + Math.cos(angle) * 36, y + Math.sin(angle) * 36)
    ctx.lineTo(x + Math.cos(angle) * 41, y + Math.sin(angle) * 41)
    ctx.stroke()
  }
  const needle = start + (end - start) * Math.max(0, Math.min(1, fraction))
  ctx.strokeStyle = accent
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.moveTo(x - Math.cos(needle) * 8, y - Math.sin(needle) * 8)
  ctx.lineTo(x + Math.cos(needle) * 32, y + Math.sin(needle) * 32)
  ctx.stroke()
  ctx.fillStyle = '#adbdc4'
  ctx.beginPath()
  ctx.arc(x, y, 3.5, 0, 2 * Math.PI)
  ctx.fill()
}

function meters(
  parent: T.Group, x: number, y: number, z: number, w: number, h: number, type: 'bus' | 'train',
) {
  const { ctx, texture } = panel(parent, x, y, z, w, h, -0.16)
  let previous = ''
  return (run: Run) => {
    const isTrain = type === 'train'
    const speed = Math.round((isTrain ? run.trainSpeed : run.speed) * 3.6)
    const linked = run.hemzkom === true && (run.phase === 'approach' || run.phase === 'stopped')
    const status = isTrain
      ? linked ? run.phase === 'stopped' ? 'TREN DURDU' : 'GEÇİT UYARISI' : 'HAT 01'
      : run.phase === 'decision' || run.phase === 'approach' ? 'MOTOR DURDU' : 'RİNG 01'
    const key = `${speed}/${status}`
    if (previous === key) return
    previous = key

    const background = ctx.createLinearGradient(0, 0, 0, 192)
    background.addColorStop(0, '#111f2d')
    background.addColorStop(1, '#0a141c')
    ctx.fillStyle = background
    ctx.fillRect(0, 0, 384, 192)
    ctx.fillStyle = linked ? '#f6c58b' : '#a8d6c1'
    ctx.fillRect(19, 21, 6, 10)
    ctx.font = 'bold 17px Arial'
    ctx.textAlign = 'left'
    ctx.fillText(status, 36, 31)
    ctx.fillStyle = '#405767'
    ctx.fillRect(19, 41, 347, 1)
    drawDial(ctx, 70, 113, speed / (isTrain ? 120 : 70), '#f1ac77')
    drawDial(ctx, 314, 113, linked ? 0.67 : 0.24 + speed / 230, '#b5e0ce')
    ctx.fillStyle = '#f3f5ee'
    ctx.font = 'bold 74px Arial'
    ctx.textAlign = 'center'
    ctx.fillText(String(speed), 192, 134)
    ctx.fillStyle = '#a8bfc7'
    ctx.font = 'bold 15px Arial'
    ctx.fillText('KM/SA', 192, 158)
    ctx.fillStyle = '#50767b'
    ctx.fillRect(42, 170, 300, 1)
    texture.needsUpdate = true
  }
}

function routeDisplay(parent: T.Group) {
  const { ctx, texture } = panel(parent, 0.54, 1.85, -3.064, 0.37, 0.19)
  ctx.fillStyle = '#10222b'
  ctx.fillRect(0, 0, 384, 192)
  ctx.strokeStyle = '#36535b'
  ctx.lineWidth = 2
  for (let x = 27; x < 384; x += 40) {
    ctx.beginPath()
    ctx.moveTo(x, 52)
    ctx.lineTo(x + 14, 176)
    ctx.stroke()
  }
  for (let y = 61; y <= 170; y += 26) {
    ctx.beginPath()
    ctx.moveTo(19, y)
    ctx.lineTo(361, y + 1.5)
    ctx.stroke()
  }
  ctx.strokeStyle = '#e5b583'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(66, 140)
  ctx.lineTo(109, 110)
  ctx.lineTo(221, 112)
  ctx.lineTo(318, 70)
  ctx.stroke()
  for (const [x, y] of [[66, 140], [221, 112], [318, 70]]) {
    ctx.beginPath()
    ctx.fillStyle = '#cbe4d5'
    ctx.arc(x, y, 5.5, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.font = 'bold 23px Arial'
  ctx.fillStyle = '#d7e6e1'
  ctx.fillText('YERLEŞKE RİNGİ', 25, 36)
  texture.needsUpdate = true
}

export function busCockpit(parent: T.Group) {
  const cockpit = new T.Group()
  parent.add(cockpit)
  const trim = paint('#60554f', 0.15, 0.54)
  rounded(cockpit, tread, 0, 1.038, -3.50, 2.29, 0.63, 0.246, 0.071)
  rounded(cockpit, graphite, 0, 1.39, -3.38, 2.33, 0.62, 0.68, 0.16)
  rounded(cockpit, dashTop, 0, 1.702, -3.40, 2.33, 0.115, 0.62, 0.057)
  rounded(cockpit, trim, 0, 1.59, -3.058, 2.18, 0.045, 0.037, 0.016)
  rounded(cockpit, graphite, -0.67, 1.77, -3.237, 0.86, 0.32, 0.28, 0.121)
  rounded(cockpit, graphite, 0.56, 1.71, -3.24, 0.52, 0.48, 0.33, 0.087)
  rounded(cockpit, tread, 0.57, 0.98, -2.93, 0.43, 0.56, 0.54, 0.084)
  const dash = meters(cockpit, -0.67, 1.817, -3.07, 0.62, 0.23, 'bus')
  routeDisplay(cockpit)
  vent(cockpit, -1.045, 1.56, -3.01, 0.17)
  vent(cockpit, -0.13, 1.62, -3.013, 0.18)
  vent(cockpit, 0.997, 1.64, -3.01, 0.20)
  for (const x of [0.40, 0.53, 0.66]) {
    aCircle(cockpit, metal, x, 1.55, -3.045, 0.038, 0.038)
    aCircle(cockpit, graphite, x, 1.55, -3.019, 0.029, 0.027)
  }
  for (let i = 0; i < 5; i++) {
    const x = 0.28 + i * 0.129
    rounded(cockpit, rubber, x, 1.417, -3.038, 0.087, 0.053, 0.046, 0.014)
    box(cockpit, i === 2 ? red : paleLamp, x, 1.417, -3.013, 0.043, 0.007, 0.003)
  }
  bar(cockpit, metal, [0.57, 1.30, -2.715], [0.57, 1.48, -2.65], 0.024)
  rounded(cockpit, rubber, 0.57, 1.49, -2.633, 0.09, 0.065, 0.086, 0.028)
  bar(cockpit, graphite, [-0.68, 1.31, -3.025], [-0.68, 1.632, -2.71], 0.075)
  const column = new T.Group()
  column.position.set(-0.68, 1.646, -2.70)
  column.rotation.x = -0.48
  cockpit.add(column)
  const wheel = new T.Group()
  column.add(wheel)
  wheel.add(new T.Mesh(new T.TorusGeometry(0.224, 0.024, 8, 36), rubber))
  for (const a of [0, Math.PI, Math.PI * 1.5])
    bar(wheel, metal, [Math.cos(a) * 0.06, Math.sin(a) * 0.06, -0.005], [Math.cos(a) * 0.206, Math.sin(a) * 0.206, 0], 0.018)
  rounded(wheel, graphite, 0, 0.015, 0.019, 0.168, 0.107, 0.075, 0.035)
  rounded(wheel, metal, 0, 0.02, 0.062, 0.057, 0.018, 0.01, 0.008)
  const pedals = [-0.77, -0.56].map(x => {
    const pedal = rounded(cockpit, tread, x, 0.88, -3.06, 0.105, 0.13, 0.048, 0.016)
    pedal.rotation.x = -0.25
    return pedal
  })

  const headliner = busLining
  rounded(cockpit, headliner, 0, 2.86, -2.78, 2.31, 0.145, 1.25, 0.065)
  rounded(cockpit, graphite, 0, 2.766, -3.40, 2.2, 0.087, 0.27, 0.036)
  rounded(cockpit, headliner, -0.62, 2.735, -3.32, 0.83, 0.052, 0.22, 0.026)
  rounded(cockpit, graphite, 0.26, 2.679, -3.32, 0.38, 0.132, 0.093, 0.044)
  rounded(cockpit, paint('#6e7c83', 0.32, 0.37), 0.26, 2.679, -3.27, 0.32, 0.087, 0.013, 0.021)
  rounded(cockpit, gold, 1.1, 1.92, -2.23, 0.045, 0.62, 0.048, 0.02)
  attachBatch(cockpit)
  return {
    update(run: Run, driver: boolean, control: Pick<Control, 'gas' | 'brake'>) {
      cockpit.visible = driver
      if (!driver) return
      wheel.rotation.z = -run.steering * 1.44
      pedals[0].rotation.x = control.brake ? -0.61 : -0.24
      pedals[1].rotation.x = control.gas ? -0.64 : -0.24
      dash(run)
    },
  }
}

export function busSalon(parent: T.Group) {
  const shelf = paint('#514b4c', 0.08, 0.7)
  const lining = paint('#7f7971', 0.03, 0.85)
  const floor = paint('#3c444c', 0.06, 0.81)
  rounded(parent, floor, 0, 0.72, 0.72, 0.84, 0.032, 5.69, 0.014)
  rounded(parent, busLining, 0, 2.853, 0.58, 2.19, 0.08, 5.68, 0.04)
  for (const side of [-1, 1]) {
    rounded(parent, lining, side * 1.174, 1.23, 0.66, 0.11, 0.54, 5.83, 0.041)
    rounded(parent, shelf, side * 1.15, 1.462, 0.65, 0.14, 0.045, 5.91, 0.021)
    rounded(parent, shelf, side * 1.005, 2.652, 0.59, 0.38, 0.146, 5.82, 0.052)
    bar(parent, gold, [side * 0.789, 2.56, -2.24], [side * 0.789, 2.56, 3.36], 0.023)
    for (const z of [-1.78, -0.55, 0.68, 1.93, 3.1]) {
      rounded(parent, paint('#735d55'), side * 1.199, 2.16, z - 0.40, 0.074, 0.82, 0.145, 0.03)
      rounded(parent, gold, side * 1.16, 2.183, z - 0.4, 0.025, 0.07, 0.176, 0.01)
      box(parent, warmLamp, side * 0.74, 2.8, z, 0.074, 0.013, 0.55)
      box(parent, metal, side * 0.38, 0.742, z, 0.015, 0.012, 0.88)
    }
    bar(parent, gold, [side * 1.05, 0.82, -1.57], [side * 1.05, 2.61, -1.57], 0.029)
  }
  rounded(parent, graphite, 0, 0.93, 3.35, 2.24, 0.43, 0.34, 0.076)
  rounded(parent, floor, 0, 1.3, 3.54, 2.22, 0.72, 0.15, 0.048)
}

export function trainCockpit(cabin: T.Group) {
  const lining = paint('#777c82', 0.1, 0.7)
  rounded(cabin, graphite, 0, 1.70, -4.42, 2.58, 0.77, 0.215, 0.059)
  rounded(cabin, graphite, 0, 1.53, -3.87, 2.60, 0.48, 1.19, 0.14)
  rounded(cabin, trainBlue, 0, 1.79, -4.02, 2.60, 0.15, 0.97, 0.065)
  rounded(cabin, dashTop, 0, 2.055, -4.345, 2.61, 0.13, 0.33, 0.065)
  rounded(cabin, graphite, -0.27, 1.99, -4.203, 0.82, 0.31, 0.33, 0.103)
  rounded(cabin, metal, 0, 1.72, -3.516, 2.39, 0.053, 0.032, 0.015)
  const updateMeters = meters(cabin, -0.27, 2.026, -4.021, 0.65, 0.255, 'train')
  for (const x of [-0.28, -0.091, 0.098]) {
    rounded(cabin, rubber, x, 1.874, -3.826, 0.133, 0.06, 0.15, 0.016)
    box(cabin, x === -0.091 ? red : paleLamp, x, 1.911, -3.825, 0.083, 0.015, 0.078)
  }
  for (let i = 0; i < 6; i++) {
    const z = -3.77 + (i % 2) * 0.115, x = -1.105 + Math.floor(i / 2) * 0.145
    aCircle(cabin, i === 2 ? green : rubber, x, 1.818, z, 0.041, 0.039).rotation.x = 0
  }
  const brake = new T.Group()
  brake.position.set(0.429, 1.88, -3.88)
  cabin.add(brake)
  rounded(cabin, graphite, 0.429, 1.848, -3.88, 0.38, 0.08, 0.43, 0.041)
  bar(brake, metal, [0, 0, 0], [0, 0.21, 0.037], 0.027)
  rounded(brake, red, 0, 0.211, 0.053, 0.20, 0.072, 0.085, 0.031)
  const throttle = new T.Group()
  throttle.position.set(0.786, 1.855, -3.70)
  cabin.add(throttle)
  bar(throttle, metal, [0, 0, 0], [0, 0.142, 0.018], 0.023)
  rounded(throttle, rubber, 0, 0.142, 0.032, 0.111, 0.061, 0.083, 0.021)
  vent(cabin, 0.60, 1.69, -3.525, 0.31)
  for (const side of [-1, 1]) {
    rounded(cabin, lining, side * 1.287, 1.68, -3.0, 0.14, 0.91, 2.31, 0.051)
    rounded(cabin, graphite, side * 1.235, 2.115, -3.22, 0.153, 0.072, 1.65, 0.031)
    rounded(cabin, lining, side * 1.326, 2.545, -4.456, 0.197, 1.133, 0.22, 0.037)
    bar(cabin, graphite, [side * 1.204, 2.13, -4.361], [side * 1.195, 3.041, -4.405], 0.033)
  }
  rounded(cabin, lining, 0, 3.044, -3.51, 2.55, 0.104, 1.92, 0.051)
  rounded(cabin, graphite, 0, 2.983, -4.29, 2.33, 0.106, 0.29, 0.03)
  box(cabin, paleLamp, 0.32, 2.98, -3.48, 0.58, 0.014, 0.139)
  rounded(cabin, tread, 0, 0.95, -3.18, 2.35, 0.14, 2.64, 0.036)
  attachBatch(cabin)
  return (run: Run) => {
    updateMeters(run)
    const braking = run.hemzkom && (run.phase === 'approach' || run.phase === 'stopped')
    brake.rotation.x = braking ? -0.58 : -0.06
    throttle.rotation.x = run.trainSpeed > 1 && !braking ? 0.34 : 0.02
  }
}
