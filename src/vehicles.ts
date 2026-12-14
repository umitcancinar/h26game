import * as T from 'three'
import { attachBatch, box, canvasMap, glow, paint, rod, rounded, sign, sphere } from './mesh'
import { BOARDING_TIME, ease, PASSENGERS, type Run } from './model'

const ivory = paint('#e5ded0', 0.13, 0.46)
const navy = paint('#223851', 0.2, 0.56)
const graphite = paint('#222633', 0.17, 0.65)
const rubber = paint('#22242b', 0.07, 0.91)
const silver = paint('#aaa5a0', 0.67, 0.31)
const gold = paint('#ca9860', 0.21)
const light = glow('#fff3cc')
const tail = glow('#e45150')
const glass = new T.MeshStandardMaterial({
  color: '#5a7689', metalness: 0.35, roughness: 0.24, opacity: 0.33, transparent: true,
  depthWrite: false, side: T.DoubleSide,
})

function panel(parent: T.Object3D, material: T.Material, vertices: number[]) {
  const geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  geometry.computeVertexNormals()
  parent.add(new T.Mesh(geometry, material))
}

function wheel(parent: T.Group, x: number, z: number, radius: number) {
  const wheel = new T.Group()
  wheel.position.set(x, radius + 0.033, z)
  const tyre = new T.Mesh(new T.CylinderGeometry(radius, radius, 0.27, 18), rubber)
  tyre.rotation.z = Math.PI / 2
  wheel.add(tyre)
  const inside = new T.Mesh(new T.CylinderGeometry(radius * 0.59, radius * 0.59, 0.28, 16), silver)
  inside.rotation.z = Math.PI / 2
  wheel.add(inside)
  const hub = new T.Mesh(new T.CylinderGeometry(radius * 0.21, radius * 0.21, 0.31, 12), graphite)
  hub.rotation.z = Math.PI / 2
  wheel.add(hub)
  parent.add(wheel)
  return wheel
}

function contactShadow(parent: T.Object3D, width: number, length: number) {
  const map = canvasMap(64, 64, ctx => {
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 31)
    g.addColorStop(0, 'rgba(8,10,16,0.70)')
    g.addColorStop(0.68, 'rgba(8,10,16,0.57)')
    g.addColorStop(1, 'rgba(8,10,16,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(width, length), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.027
  parent.add(mesh)
  return mesh
}

function seat(parent: T.Group, x: number, z: number, upholstery = navy, driver = false) {
  const width = driver ? 0.6 : 0.51
  rounded(parent, graphite, x, 0.83, z, 0.29, 0.46, 0.23, 0.04)
  rounded(parent, upholstery, x, 1.075, z, width, 0.17, 0.55)
  rounded(parent, upholstery, x, 1.43, z + 0.24, width, 0.69, 0.158).rotation.x = -0.08
  rounded(parent, graphite, x, 1.79, z + 0.28, width * 0.76, 0.16, 0.16)
  for (const side of [-1, 1]) rounded(parent, graphite, x + side * width * 0.47, 1.32, z, 0.052, 0.075, 0.44)
}

function instruments(parent: T.Group, x: number, y: number, z: number, width: number, label: string) {
  const map = canvasMap(256, 128, () => {})
  const ctx = (map.image as HTMLCanvasElement).getContext('2d')!
  const material = new T.MeshBasicMaterial({ map })
  const display = new T.Mesh(new T.PlaneGeometry(width, width * 0.48), material)
  display.position.set(x, y, z)
  display.rotation.x = -0.24
  parent.add(display)
  let last = ''
  return (speed: number, alert: boolean) => {
    const kmh = Math.round(speed * 3.6)
    const key = `${kmh}:${alert}`
    if (key === last) return
    last = key
    ctx.fillStyle = '#111e28'
    ctx.fillRect(0, 0, 256, 128)
    ctx.fillStyle = alert ? '#f8c789' : '#90c0b5'
    ctx.fillRect(13, 16, 4, 96)
    ctx.font = 'bold 20px Arial'
    ctx.fillText(alert ? 'GEÇİT UYARISI' : label, 31, 36)
    ctx.fillStyle = '#e5f2e6'
    ctx.font = 'bold 62px Arial'
    ctx.fillText(String(kmh), 28, 103)
    ctx.fillStyle = '#9cabb2'
    ctx.font = 'bold 19px Arial'
    ctx.fillText('KM/SA', 144, 100)
    map.needsUpdate = true
  }
}

function student(colors: [string, string, string]) {
  const group = new T.Group()
  const outfit = paint(colors[0]), skin = paint(colors[1]), bag = paint(colors[2])
  rounded(group, outfit, 0, 1.18, 0, 0.43, 0.61, 0.27, 0.107)
  sphere(group, skin, 0, 1.66, -0.018, 0.159, 0.197, 0.148)
  sphere(group, paint('#302931'), 0.002, 1.74, 0.021, 0.167, 0.153, 0.143)
  rounded(group, bag, 0, 1.20, 0.18, 0.31, 0.42, 0.19, 0.07)
  for (const side of [-1, 1]) {
    sphere(group, graphite, side * 0.057, 1.66, -0.154, 0.012, 0.01, 0.008)
    rounded(group, outfit, side * 0.248, 1.18, -0.01, 0.113, 0.48, 0.112, 0.05).rotation.z = side * 0.11
    sphere(group, skin, side * 0.277, 0.915, -0.02, 0.065, 0.072, 0.064)
  }
  const legs = [-0.103, 0.103].map(x => {
    const leg = new T.Group()
    leg.position.set(x, 0.89, 0)
    rounded(leg, paint('#424c64'), 0, -0.39, 0, 0.15, 0.79, 0.16, 0.05)
    rounded(leg, graphite, 0, -0.83, -0.053, 0.16, 0.14, 0.29, 0.055)
    group.add(leg)
    return leg
  })
  return { group, legs }
}

export function createBus(scene: T.Scene) {
  const root = new T.Group()
  root.name = 'EBYÜ Ring Servisi'
  scene.add(root)
  const chassis = new T.Group(), windows = new T.Group(), interior = new T.Group()
  root.add(chassis, windows, interior)
  contactShadow(root, 4.35, 9.1)
  rounded(chassis, ivory, 0, 1.016, 0.09, 2.56, 1.12, 7.45, 0.25)
  rounded(chassis, graphite, 0, 0.536, -3.70, 2.46, 0.25, 0.2, 0.08)
  rounded(chassis, graphite, 0, 0.48, 3.67, 2.48, 0.26, 0.21, 0.07)
  rounded(chassis, ivory, 0, 2.99, 0.03, 2.59, 0.36, 7.34, 0.17)
  rounded(chassis, paint('#d7cfbf', 0.08), 0.06, 3.18, 0.63, 1.40, 0.16, 2.64)
  rounded(chassis, graphite, 0, 1.62, -3.704, 2.36, 0.82, 0.18, 0.13)
  rounded(chassis, graphite, 0, 1.49, 3.69, 2.46, 0.18, 0.11)
  for (const x of [-0.93, 0.93]) {
    rounded(chassis, silver, x, 1.01, -3.76, 0.49, 0.33, 0.11)
    rounded(chassis, light, x, 1.045, -3.825, 0.32, 0.116, 0.036)
    rounded(chassis, tail, x, 0.83, 3.808, 0.18, 0.41, 0.052)
  }
  for (let i = 0; i < 5; i++) box(chassis, graphite, 0.02, 0.78 + i * 0.052, -3.777, 0.97, 0.025, 0.028)
  sign(chassis, ['EBYÜ 26'], 0.51, 0.144, 0, 0.68, -3.845,
    { angle: Math.PI, fill: '#d5d3c9', color: '#171d27', size: 102 })
  sign(chassis, ['YERLEŞKE RİNGİ'], 1.55, 0.255, 0, 2.74, -3.609,
    { angle: Math.PI, fill: '#25252b', color: '#ffca80', size: 85 }).material.side = T.FrontSide
  panel(windows, glass, [
    -1.19, 1.68, -3.79, -1.17, 2.85, -3.55, 1.17, 2.85, -3.55, 1.19, 1.68, -3.79,
  ])
  rounded(chassis, graphite, 0, 2.19, -3.69, 0.027, 1.129, 0.047).rotation.x = 0.19
  panel(windows, glass, [
    1.18, 1.65, 3.695, 1.16, 2.82, 3.63, -1.16, 2.82, 3.63, -1.18, 1.65, 3.695,
  ])
  const glassShard = new T.Group()
  root.add(glassShard)
  glassShard.visible = false
  for (let i = 0; i < 10; i++) {
    const y = 1.76 + (i % 5) * 0.21
    const z = -2.2 + i * 0.42
    const geom = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([
      -1.293, y, z, -1.286, y + 0.15, z + 0.18, -1.288, y - 0.079, z + 0.24,
    ], 3))
    geom.computeVertexNormals()
    glassShard.add(new T.Mesh(geom, glass))
  }
  for (const side of [-1, 1]) {
    rounded(chassis, navy, side * 1.287, 1.43, 0.07, 0.036, 0.158, 6.98, 0.012)
    box(chassis, gold, side * 1.292, 1.325, 0.07, 0.037, 0.042, 6.98)
    for (const z of [-3.48, -2.33, -1.16, 0.08, 1.3, 2.57, 3.53])
      rounded(chassis, graphite, side * 1.238, 2.18, z, 0.125, 1.38, 0.076, 0.014)
    for (const z of [-2.89, -1.77, -0.55, 0.69, 1.93, 3.04]) {
      if (side === 1 && z < -1.77) continue
      box(windows, glass, side * 1.29, 2.188, z, 0.022, 1.23, z === 3.04 ? 0.98 : 1.16)
      for (const across of [-0.45, 0.45]) {
        box(interior, paint('#806b61'), side * 1.21, 2.61, z + across, 0.054, 0.271, 0.1)
      }
    }
    sign(chassis, ['ERZİNCAN BİNALİ YILDIRIM', 'ÜNİVERSİTESİ'], 4.95, 0.67, side * 1.307, 1.039, 0.32,
      { angle: side * Math.PI / 2, fill: '', color: '#1b2a45', size: 82 })
    box(chassis, graphite, side * 1.47, 2.28, -3.35, 0.49, 0.064, 0.067)
    rounded(chassis, graphite, side * 1.72, 2.165, -3.32, 0.169, 0.48, 0.21)
    for (const z of [-1.72, 1.71]) {
      const fender = new T.Mesh(new T.TorusGeometry(0.576, 0.078, 7, 16, Math.PI), graphite)
      fender.position.set(side * 1.281, 0.572, z)
      fender.rotation.y = Math.PI / 2
      chassis.add(fender)
    }
  }
  const door = new T.Group()
  door.position.set(1.296, 0, -3.47)
  rounded(door, graphite, 0, 1.64, 0.545, 0.105, 2.36, 1.07, 0.039)
  box(door, glass, 0.059, 1.83, 0.55, 0.021, 1.63, 0.88)
  rounded(door, ivory, 0.067, 0.76, 0.55, 0.044, 0.64, 0.96, 0.032)
  box(door, gold, 0.084, 1.146, 0.55, 0.042, 0.055, 0.91)
  root.add(door)

  rounded(interior, paint('#565b67'), 0, 0.645, 0.1, 2.43, 0.16, 7.19, 0.03)
  for (const z of [-1.23, -0.21, 0.81, 1.83, 2.76]) {
    seat(interior, -0.78, z)
    seat(interior, 0.78, z)
  }
  seat(interior, -0.71, -2.13, graphite, true)
  rounded(interior, graphite, 0, 1.70, -3.451, 2.30, 0.43, 0.74, 0.10)
  rounded(interior, paint('#394255'), -0.71, 1.79, -3.11, 0.74, 0.14, 0.49, 0.061)
  rounded(interior, paint('#383840'), 0.04, 1.86, -3.31, 1.62, 0.07, 0.31, 0.034)
  for (const x of [-0.05, 0.28, 0.8]) {
    rounded(interior, graphite, x, 1.81, -3.095, 0.21, 0.091, 0.041, 0.023)
    for (let i = 0; i < 3; i++) box(interior, silver, x, 1.793 + i * 0.024, -3.067, 0.169, 0.008, 0.014)
  }
  for (let i = 0; i < 5; i++) {
    rounded(interior, i === 0 ? glow('#d88561') : paint('#506474'), 0.05 + i * 0.103, 1.734, -2.98, 0.067, 0.052, 0.038, 0.009)
  }
  // The small screen, wheel and seams remain legible in the driver camera.
  const wheelRing = new T.Mesh(new T.TorusGeometry(0.256, 0.03, 9, 28), rubber)
  wheelRing.position.set(-0.71, 1.72, -2.9)
  wheelRing.rotation.x = -0.42
  interior.add(wheelRing)
  rounded(interior, graphite, -0.71, 1.716, -2.87, 0.36, 0.073, 0.07, 0.022)
  rounded(interior, silver, -0.71, 1.71, -2.823, 0.088, 0.05, 0.023, 0.016)
  const dash = instruments(interior, -0.71, 1.91, -3.09, 0.32, 'RİNG 01')
  for (const z of [-1.8, -0.66, 0.5, 1.66, 2.82]) {
    box(interior, glow('#ffdfac'), 0, 2.825, z, 0.42, 0.024, 0.109)
  }
  const rail = new T.Vector3()
  rod(interior, gold, rail.set(-1.06, 2.64, -1.7).clone(), rail.set(-1.06, 2.64, 2.9), 0.025)
  rod(interior, gold, rail.set(1.06, 2.64, -1.7).clone(), rail.set(1.06, 2.64, 2.9), 0.025)
  attachBatch(chassis)
  attachBatch(interior)

  const wheels = [-1.12, 1.12].flatMap(x => [-1.72, 1.71].map(z => wheel(root, x, z, 0.52)))
  const palette: [string, string, string][] = [
    ['#cb8451', '#b58165', '#334e67'],
    ['#758f84', '#d7a27e', '#463348'],
    ['#867192', '#987057', '#4b5969'],
    ['#526d91', '#cb8d72', '#a25e4d'],
  ]
  const riders = palette.slice(0, PASSENGERS).map(colors => {
    const rider = student(colors)
    scene.add(rider.group)
    return rider
  })
  let spin = 0
  return {
    root,
    update(run: Run, dt: number, outside: boolean) {
      const collision = run.phase === 'impact' || run.phase === 'crashed'
      const bend = collision ? run.slide : 0
      const bounce = run.phase === 'impact' ? Math.sin(Math.PI * Math.min(1, run.elapsed / 0.78)) * 0.23 : 0
      root.position.set(run.x + bend * 9.6, 0.035 + 0.095 * ease((5 - Math.abs(run.z)) / 3.1) + bounce, run.z - bend * 1.86)
      root.rotation.set(0, -run.steering * 0.14 + bend * 0.90, -run.steering * 0.022 - bend * 0.105)
      chassis.scale.set(1 - bend * 0.21, 1 - bend * 0.14, 1 - bend * 0.04)
      chassis.position.y = -0.08 * bend
      glassShard.visible = collision
      windows.visible = outside && !collision
      if (!outside) dash(run.speed, false)
      door.rotation.y = run.phase === 'boarding' ? 1.48 * ease(run.elapsed / 0.64) *
        (1 - ease((run.elapsed - BOARDING_TIME + 0.83) / 0.83)) : 0
      spin += run.speed * dt / 0.52
      wheels.forEach(tire => { tire.rotation.x = spin })

      riders.forEach((rider, i) => {
        const walk = run.phase === 'boarding' && i >= run.boarded
        if (walk) {
          if (rider.group.parent !== scene) scene.add(rider.group)
          const p = ease((run.elapsed - 0.82 * i - 0.08) / 2.05)
          rider.group.scale.setScalar(1)
          rider.group.position.set(8.8 - 5.34 * p, 0.14 + Math.sin(Math.PI * p) * 0.11, 101.1 + i * 0.94 - p * i * 0.94)
          rider.group.rotation.y = Math.PI / 2
          rider.legs.forEach((leg, side) => { leg.rotation.x = Math.sin(p * 17 + side * Math.PI) * 0.4 * Math.sin(p * Math.PI) })
        } else {
          if (rider.group.parent !== interior) interior.add(rider.group)
          rider.group.position.set(i % 2 ? 0.78 : -0.78, 0.796, i < 2 ? 0.89 : 1.93)
          rider.group.rotation.set(0, 0, bend * 0.12 * (i % 2 ? -1 : 1))
          rider.group.scale.setScalar(0.69)
          rider.legs.forEach(leg => { leg.rotation.x = -1.26 })
        }
      })
    },
  }
}

export function createTrain(scene: T.Scene) {
  const root = new T.Group()
  const main = new T.Group()
  const cabin = new T.Group()
  const windows = new T.Group()
  root.add(main, cabin, windows)
  root.rotation.y = -Math.PI / 2
  scene.add(root)
  for (let i = 0; i < 3; i++) {
    const z = i * 12.9 + 1.95
    rounded(main, ivory, 0, 1.13, z, 2.92, 1.25, 12.65, 0.21)
    rounded(main, navy, 0, 0.52, z, 2.71, 0.51, 12.61, 0.094)
    rounded(main, ivory, 0, 3.2, z, 2.89, 0.40, 12.71, 0.17)
    box(main, graphite, 0, 2.37, z + 6.22, 2.87, 1.36, 0.16)
    for (const side of [-1, 1]) {
      box(main, paint('#a24a43'), side * 1.463, 1.44, z, 0.048, 0.17, 12.22)
      for (let j = 0; j < 7; j++) {
        const at = z - 5.32 + j * 1.74
        if (i > 0 || j > 0) box(main, paint('#414f67', 0.2), side * 1.451, 2.23, at, 0.077, 1.1, 1.36)
        box(main, ivory, side * 1.411, 2.34, at - 0.78, 0.147, 1.58, 0.21)
      }
    }
    for (const x of [-1.13, 1.13]) {
      for (const dz of [-4.54, -3.65, 3.65, 4.54]) wheel(main, x, z + dz, 0.415)
    }
  }
  rounded(main, ivory, 0, 1.10, -4.525, 2.87, 1.51, 0.228, 0.115)
  for (const side of [-1, 1]) {
    rounded(main, graphite, side * 0.966, 1.232, -4.673, 0.62, 0.292, 0.14, 0.066)
    rounded(main, light, side * 0.966, 1.248, -4.76, 0.377, 0.139, 0.046, 0.029)
    box(main, ivory, side * 1.391, 2.4, -4.51, 0.23, 1.48, 0.25)
  }
  box(main, graphite, 0, 2.431, -4.646, 0.088, 1.321, 0.081)
  box(windows, glass, 0, 2.433, -4.59, 2.61, 1.291, 0.067)
  sign(main, ['ANADOLU 26'], 1.31, 0.26, 0, 1.672, -4.665, { angle: Math.PI, size: 98, fill: '#203951' })
  rounded(cabin, paint('#384956'), 0, 1.54, -3.82, 2.65, 0.34, 1.58, 0.082)
  rounded(cabin, graphite, 0, 1.98, -4.255, 2.57, 0.31, 0.66)
  rounded(cabin, navy, 0, 2.175, -4.233, 2.36, 0.08, 0.63, 0.036)
  rounded(cabin, graphite, -0.63, 2.22, -4.14, 0.63, 0.26, 0.19, 0.048)
  const dash = instruments(cabin, -0.63, 2.23, -4.036, 0.49, 'ANADOLU 26')
  for (let i = 0; i < 7; i++) {
    rounded(cabin, i === 4 ? glow('#d27952') : paint('#747d84'), -0.22 + i * 0.146, 2.245, -3.99, 0.073, 0.041, 0.083, 0.012)
  }
  rod(cabin, graphite, new T.Vector3(0.81, 2.17, -4.11), new T.Vector3(0.86, 2.34, -4.04), 0.034)
  rounded(cabin, gold, 0.863, 2.35, -4.03, 0.22, 0.081, 0.075)
  seat(cabin, -0.65, -2.82, graphite, true)
  attachBatch(main)
  attachBatch(cabin)
  return {
    root,
    update(run: Run, inCabin: boolean) {
      root.position.set(run.trainX, 0.17, 0)
      windows.visible = !inCabin
      cabin.visible = inCabin
      if (inCabin) dash(run.trainSpeed, run.hemzkom === true)
    },
  }
}
