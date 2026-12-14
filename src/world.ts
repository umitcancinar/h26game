import * as T from 'three'
import { blockSet, box, canvasMap, glow, paint, rounded, seeded, sign } from './mesh'

const dusk = '#596177'
const ivories = ['#c9c7ad', '#c9bca5', '#b8b6ab']
const random = seeded(2606)

function addSky(scene: T.Scene) {
  scene.fog = new T.FogExp2(dusk, 0.0044)
  const sky = new T.Mesh(
    new T.SphereGeometry(480, 30, 15),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        zenith: { value: new T.Color('#141c35') },
        horizon: { value: new T.Color('#aa8290') },
        sun: { value: new T.Color('#fab58b') },
      },
      vertexShader: 'varying vec3 vPoint; void main(){vPoint=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
        varying vec3 vPoint;
        uniform vec3 zenith,horizon,sun;
        void main(){
          vec3 direction=normalize(vPoint);
          vec3 tint=mix(horizon,zenith,smoothstep(-.09,.52,direction.y));
          float toward=max(0.,dot(direction,normalize(vec3(-.63,.085,-.76))));
          tint=mix(tint,sun,pow(toward,15.)*.31);
          tint+=vec3(1.,.56,.31)*smoothstep(.99965,.99983,toward)*.7;
          gl_FragColor=vec4(tint,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -100
  scene.add(sky)

  for (let i = 0; i < 2; i++) {
    const positions: number[] = []
    const rings: T.Vector3[][] = [[], [], []]
    const count = 96
    for (let j = 0; j <= count; j++) {
      const a = j / count * Math.PI * 2
      const range = 233 + i * 76
      const ridge = (23 + Math.sin(j * 0.54 + i) * 11 + Math.cos(j * 0.23 - i) * 18 + random() * 7) * (1 + i * 0.21)
      rings[0].push(new T.Vector3(Math.cos(a) * (range - 26), -2, Math.sin(a) * (range - 26)))
      rings[1].push(new T.Vector3(Math.cos(a) * range, Math.max(5, ridge), Math.sin(a) * range))
      rings[2].push(new T.Vector3(Math.cos(a) * (range + 16), -5, Math.sin(a) * (range + 16)))
    }
    for (let ring = 0; ring < 2; ring++) {
      for (let j = 1; j <= count; j++) {
        const a = rings[ring][j - 1], b = rings[ring][j]
        const c = rings[ring + 1][j - 1], d = rings[ring + 1][j]
        positions.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...b.toArray(), ...d.toArray(), ...c.toArray())
      }
    }
    const geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.computeVertexNormals()
    scene.add(new T.Mesh(geometry, new T.MeshStandardMaterial({
      color: i ? '#616987' : '#3f4d65', flatShading: true, side: T.DoubleSide,
    })))
  }
}

function roadSurface() {
  const variation = seeded(206)
  const map = canvasMap(192, 192, ctx => {
    ctx.fillStyle = '#78787e'
    ctx.fillRect(0, 0, 192, 192)
    for (let i = 0; i < 3800; i++) {
      ctx.fillStyle = variation() > 0.6 ? '#9b9899' : '#66666c'
      ctx.globalAlpha = 0.2 + variation() * 0.23
      ctx.fillRect(variation() * 192, variation() * 192, 0.7 + variation() * 2, 1 + variation() * 2)
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(3, 80)
  return new T.MeshStandardMaterial({ color: '#686975', map, roughness: 0.96 })
}

function flag(parent: T.Group, x: number, z: number) {
  box(parent, paint('#6a7182', 0.6), x, 3.5, z, 0.09, 7, 0.09)
  const map = canvasMap(240, 160, ctx => {
    ctx.fillStyle = '#c5313c'
    ctx.fillRect(0, 0, 240, 160)
    ctx.fillStyle = '#fff2e3'
    ctx.beginPath()
    ctx.arc(96, 80, 35, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#c5313c'
    ctx.beginPath()
    ctx.arc(106, 77, 28, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff2e3'
    ctx.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - Math.PI / 2
      const r = i % 2 ? 7 : 18
      const px = 144 + Math.cos(a) * r, py = 80 + Math.sin(a) * r
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.fill()
  })
  const surface = new T.Mesh(new T.PlaneGeometry(2.45, 1.55, 5, 2), new T.MeshBasicMaterial({ map, side: T.DoubleSide }))
  const vertices = surface.geometry.getAttribute('position')
  for (let i = 0; i < vertices.count; i++) vertices.setZ(i, Math.sin(i % 6) * 0.13)
  surface.position.set(x + 1.23, 6.2, z)
  parent.add(surface)
}

function dorm(parent: T.Group, blocks: ReturnType<typeof blockSet>, x: number, z: number, arrival: boolean, length: number) {
  const plaster = paint(arrival ? '#9397a0' : '#d6c8aa')
  const band = paint(arrival ? '#707485' : '#dca542')
  const trim = paint(arrival ? '#363c4b' : '#593c39')
  const glass = paint('#263344', 0.28, 0.28)
  const lit = [glow('#f2ae66'), glow('#9aaebc'), glow('#c99669')]
  const floors = arrival ? 5 : 6
  const height = floors * 2.46
  const bays = Math.floor(length / 2.8)
  blocks.add(plaster, x, height / 2, z, 10.5, height, length)
  blocks.add(trim, x, height + 0.13, z, 11, 0.26, length + 0.52)
  blocks.add(plaster, x + 1, height + 0.9, z + length / 2 - 5, 6, 1.8, 6.1)
  blocks.add(trim, x + 1, height + 1.89, z + length / 2 - 5, 6.2, 0.24, 6.3)

  for (let i = 0; i < bays; i++) {
    const at = z - length / 2 + (i + 0.5) * length / bays
    const stripe = i % (arrival ? 3 : 4) === 1
    if (stripe) blocks.add(band, x - 5.29, height / 2, at, 0.11, height, 2.36)
    for (let floor = 0; floor < floors; floor++) {
      const y = 1.85 + floor * 2.46
      const window = random() > 0.56 ? lit[(i + floor) % 3] : glass
      blocks.add(trim, x - 5.35, y, at, 0.075, 1.32, 1.47)
      blocks.add(window, x - 5.4, y, at, 0.045, 1.1, 1.21)
      blocks.add(plaster, x - 5.44, y, at, 0.05, 1.13, 0.052)
      blocks.add(plaster, x - 5.44, y - 0.59, at, 0.17, 0.075, 1.43)
    }
  }
  for (let floor = 0; floor < floors; floor++) {
    const y = 1.85 + floor * 2.46
    for (let bay = 0; bay < 4; bay++) {
      const bx = x - 3.7 + bay * 2.45
      blocks.add(trim, bx, y, z + length / 2 + 0.028, 1.43, 1.32, 0.13)
      blocks.add(floor % 2 ? lit[0] : glass, bx, y, z + length / 2 + 0.1, 1.19, 1.08, 0.03)
    }
    if (!arrival) blocks.add(trim, x - 5.39, y + 0.9, z, 0.11, 0.09, length - 0.4)
  }
  const entrance = z + 5
  blocks.add(trim, x - 6.9, 2.76, entrance, 3.95, 0.3, 5.3)
  blocks.add(lit[0], x - 6.88, 2.57, entrance, 2.6, 0.047, 4.14)
  blocks.add(glass, x - 5.47, 1.26, entrance, 0.16, 2.45, 2.9)
  for (const side of [-1, 1]) {
    blocks.add(trim, x - 8.6, 1.36, entrance + side * 2.37, 0.22, 2.7, 0.22)
  }
  if (arrival) {
    sign(parent, ['YERLEŞKE YURDU'], 6.9, 1.46, x - 8.94, 3.16, entrance,
      { angle: -Math.PI / 2, fill: '#633641', size: 74 })
  } else {
    for (const side of [-1, 1]) {
      blocks.add(plaster, 10.25, 1.87, entrance + side * 3.08, 0.37, 3.74, 0.37)
    }
    sign(parent, ['ÖĞRENCİ YURDU', 'ERZİNCAN'], 6.5, 1.28, 10.03, 3.25, entrance,
      { angle: -Math.PI / 2, fill: '#9b313a', size: 71 })
  }
  flag(parent, x - 9.3, entrance + 8.1)
}

function gate(parent: T.Group, blocks: ReturnType<typeof blockSet>) {
  const ivory = paint('#ded3bc')
  const blue = paint('#2d4979')
  const lit = glow('#eabd84')
  const centers = [13, 22.8, 32.6]
  for (const x of centers) {
    blocks.add(ivory, x, 3.04, -43, x === 22.8 ? 1.38 : 0.92, 6.08, 1.1)
    blocks.add(lit, x, 2.05, -42.44, 0.13, 3.2, 0.049)
    blocks.add(blue, x, 0.19, -43, 1.35, 0.38, 1.53)
  }
  blocks.add(ivory, 22.8, 5.88, -43.5, 21.58, 0.43, 2.3)
  blocks.add(lit, 22.8, 5.63, -43, 18.85, 0.065, 0.13)
  sign(parent, ['ERZİNCAN BİNALİ YILDIRIM ÜNİVERSİTESİ'], 20.3, 1.5, 22.8, 6.02, -42.29,
    { size: 47, fill: '#233e71' })
  sign(parent, ['EBYÜ'], 1.38, 0.68, 22.8, 4.07, -42.43, { fill: '#233e71', size: 84 })
}

function trees(scene: T.Scene) {
  const seed = seeded(2626)
  const pine = new T.ConeGeometry(1, 2, 7)
  const trunk = new T.CylinderGeometry(0.13, 0.23, 2.5, 6)
  const crowns = new T.InstancedMesh(pine, paint('#384f47'), 135)
  const trunks = new T.InstancedMesh(trunk, paint('#514334'), 45)
  const transform = new T.Object3D()
  for (let i = 0; i < 45; i++) {
    const x = i % 3 === 0 ? -22 - seed() * 91 : 20 + seed() * 108
    const z = (i % 2 ? -1 : 1) * (24 + seed() * 138)
    const height = 0.75 + seed() * 0.85
    transform.position.set(x, height * 1.22, z)
    transform.scale.setScalar(height)
    transform.updateMatrix()
    trunks.setMatrixAt(i, transform.matrix)
    for (let j = 0; j < 3; j++) {
      transform.position.y = height * (2.25 + j * 0.88)
      const spread = height * (1.48 - j * 0.23)
      transform.scale.set(spread, height * 1.03, spread)
      transform.rotation.y = i * 2.24 + j * 0.7
      transform.updateMatrix()
      crowns.setMatrixAt(i * 3 + j, transform.matrix)
      crowns.setColorAt(i * 3 + j, new T.Color().setHSL(0.25 + seed() * 0.12, 0.24, 0.35 + j * 0.12 + seed() * 0.12))
    }
  }
  scene.add(crowns, trunks)
}

function grounds(scene: T.Scene, blocks: ReturnType<typeof blockSet>) {
  const rng = seeded(185)
  const map = canvasMap(192, 192, ctx => {
    ctx.fillStyle = '#696a57'
    ctx.fillRect(0, 0, 192, 192)
    for (let j = 0; j < 5000; j++) {
      ctx.fillStyle = j % 3 ? '#575b49' : '#817a63'
      ctx.globalAlpha = 0.16 + rng() * 0.42
      ctx.fillRect(rng() * 192, rng() * 192, 1 + rng() * 3, 1 + rng() * 3)
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(96, 96)
  const turf = new T.Mesh(new T.PlaneGeometry(720, 720), new T.MeshStandardMaterial({ map, roughness: 0.98 }))
  turf.rotation.x = -Math.PI / 2
  turf.position.y = -0.032
  scene.add(turf)
  const leaves = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), paint('#66735b'), 81)
  const bush = new T.Object3D()
  let index = 0
  for (const start of [68, 93, 115, -105, -82, -61, -50, -33, 37]) {
    for (const side of [1, -1]) {
      if (index >= 81) break
      const x = side * (9.2 + rng() * 0.5)
      blocks.add(paint('#53565c'), x, 0.25, start, 1.66, 0.49, 4.5)
      blocks.add(paint('#6e6a61'), x, 0.5, start, 1.59, 0.05, 4.44)
      for (let j = 0; j < 5 && index < 81; j++) {
        bush.position.set(x + (rng() - 0.5) * 0.45, 0.67 + rng() * 0.18, start - 1.78 + j * 0.87)
        bush.rotation.y = rng() * Math.PI
        bush.scale.set(0.52 + rng() * 0.19, 0.33 + rng() * 0.25, 0.65)
        bush.updateMatrix()
        leaves.setMatrixAt(index, bush.matrix)
        leaves.setColorAt(index++, new T.Color().setHSL(0.25 + rng() * 0.08, 0.12, 0.46 + rng() * 0.2))
      }
    }
  }
  leaves.count = index
  scene.add(leaves)
}

function crossing(scene: T.Scene, blocks: ReturnType<typeof blockSet>) {
  const steel = paint('#818595', 0.74, 0.25)
  const tie = paint('#494347')
  const bed = paint('#646472')
  const dark = paint('#252c3a')
  const white = paint('#eedcba')
  const red = paint('#b83e40')
  blocks.add(bed, 0, 0.029, 0, 420, 0.12, 4.7)
  for (let x = -202; x < 206; x += 0.78) blocks.add(tie, x, 0.108, 0, 0.29, 0.16, 3.45)
  for (const z of [-0.88, 0.88]) blocks.add(steel, 0, 0.217, z, 420, 0.16, 0.105)
  for (let i = 0; i < 10; i++) blocks.add(paint(i % 2 ? '#656473' : '#696a74'), -5.48 + 1.22 * i, 0.135, 0, 1.17, 0.17, 3.1)
  const arms: T.Group[] = []
  const signals: T.Mesh<T.SphereGeometry, T.MeshBasicMaterial>[][] = []
  for (const side of [-1, 1]) {
    const station = new T.Group()
    station.position.set(side * 5.58, 0, side * 4.3)
    station.rotation.y = side === 1 ? 0 : Math.PI
    scene.add(station)
    rounded(station, dark, 0, 0.42, 0, 0.54, 0.84, 0.56)
    box(station, steel, 0, 1.66, 0, 0.12, 2.9, 0.11)
    box(station, white, 0, 3.07, 0.08, 1.42, 0.22, 0.09).rotation.z = Math.PI / 4
    box(station, white, 0, 3.07, 0.08, 1.42, 0.22, 0.09).rotation.z = -Math.PI / 4
    const pair = [-0.27, 0.27].map(x => {
      rounded(station, dark, x, 2.42, 0.11, 0.43, 0.43, 0.20, 0.085)
      const lamp = new T.Mesh(new T.SphereGeometry(0.119, 9, 7), glow('#34151d'))
      lamp.position.set(x, 2.42, 0.243)
      lamp.scale.z = 0.4
      station.add(lamp)
      return lamp
    })
    signals.push(pair)
    const arm = new T.Group()
    arm.position.set(0, 0.92, 0.22)
    for (let i = 0; i < 11; i++) box(arm, i % 2 ? white : red, -0.27 - i * 0.52, 0, 0, 0.517, 0.115, 0.12)
    station.add(arm)
    arms.push(arm)
  }
  return {
    update(progress: number, time: number) {
      arms.forEach((arm, i) => {
        arm.rotation.z = -(1 - progress) * 1.37
        signals[i].forEach((lamp, j) => lamp.material.color.set(progress > 0.02 && Math.floor(time * 3.5) % 2 === j ? '#ff394d' : '#411520'))
      })
    },
  }
}

export function createWorld(scene: T.Scene) {
  addSky(scene)
  const base = new T.Group()
  scene.add(base)
  const blocks = blockSet(base)
  const road = new T.Mesh(new T.PlaneGeometry(10.8, 450), roadSurface())
  road.rotation.x = -Math.PI / 2
  road.position.y = 0.044
  scene.add(road)
  grounds(scene, blocks)
  const path = paint('#88837b')
  const chalk = paint('#ddd8c7')
  const rail = paint('#817f85', 0.27)
  const stripe = paint('#d9ac65')
  for (const side of [-1, 1]) {
    for (const z of [-108, 108]) blocks.add(path, side * 7.0, 0.069, z, 3.15, 0.16, 209.7)
    for (const z of [-113, 113]) blocks.add(chalk, side * 4.98, 0.05, z, 0.093, 0.016, 216)
    for (let z = -205; z < 205; z += 7.5) {
      if (Math.abs(z) < 7.5) continue
      blocks.add(rail, side * 11.1, 0.73, z, 0.095, 1.37, 0.095)
      if (z > -109 && z < 134) {
        for (const y of [0.47, 0.91]) blocks.add(rail, side * 11.1, y, z + 3.7, 0.055, 0.068, 7.31)
      }
    }
  }
  for (let z = -209; z < 208; z += 5.8) {
    if (Math.abs(z) > 5.3) blocks.add(stripe, 0, 0.051, z, 0.09, 0.01, 2.96)
  }
  for (const at of [-77, 104]) {
    blocks.add(paint('#777278'), 3.18, 0.056, at, 3.13, 0.017, 13.2)
    for (const dx of [1.55, 4.72]) blocks.add(chalk, dx, 0.066, at, 0.075, 0.008, 13.5)
    for (const dz of [-6.7, 6.7]) blocks.add(chalk, 3.14, 0.066, at + dz, 3.18, 0.008, 0.073)
    sign(base, ['RİNG', at > 0 ? 'BİNİŞ' : 'VARIŞ'], 0.81, 1.02, 5.56, 2.23, at - 1,
      { angle: -0.75, size: 98, fill: '#203e62' })
    blocks.add(rail, 5.57, 1.18, at - 1, 0.065, 2.38, 0.07)
  }
  dorm(base, blocks, 20.6, 88, false, 31.4)
  dorm(base, blocks, 26.6, 119, false, 23.8)
  dorm(base, blocks, 21.0, -85.1, true, 38.4)
  gate(base, blocks)
  for (let i = 0; i < 11; i++) {
    const z = i < 6 ? -18 - i * 14.9 : 12 + i * 13.1
    const x = -17 - random() * 7
    const h = 2.5 + random() * 3.2
    const w = 5 + random() * 5
    blocks.add(paint(ivories[i % ivories.length]), x, h / 2, z, w, h, 7.2)
    blocks.add(paint('#514148'), x, h + 0.09, z, w + 0.54, 0.29, 7.7)
    for (const dz of [-2.25, 0, 2.25]) blocks.add(glow('#ae855f'), x + w / 2 + 0.04, h * 0.65, z + dz, 0.07, 0.87, 0.88)
  }

  const lampLight = canvasMap(64, 64, ctx => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 31)
    g.addColorStop(0, 'rgba(245,175,100,.38)')
    g.addColorStop(1, 'rgba(245,175,100,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
  })
  const puddle = new T.MeshBasicMaterial({ map: lampLight, transparent: true, depthWrite: false, blending: T.AdditiveBlending })
  const fixture = paint('#303744', 0.6)
  const bulb = glow('#ffdea3')
  for (let i = 0; i < 18; i++) {
    const side = i % 2 ? -1 : 1
    const z = 137 - i * 16.1
    const x = side * 6.92
    blocks.add(fixture, x, 3.17, z, 0.094, 6.34, 0.107)
    blocks.add(fixture, x - side * 0.71, 6.27, z, 1.43, 0.11, 0.13)
    blocks.add(bulb, x - side * 1.23, 6.2, z, 0.43, 0.077, 0.21)
    const pool = new T.Mesh(new T.PlaneGeometry(8.6, 13.1), puddle)
    pool.rotation.x = -Math.PI / 2
    pool.position.set(x - side * 2.68, 0.073, z)
    scene.add(pool)
  }

  const copper = paint('#b16d3f', 0.48, 0.36)
  const monument = new T.Group()
  monument.position.set(-14.1, 0.24, -20)
  scene.add(monument)
  blocks.add(paint('#3e414c'), -14.1, 0.2, -20.1, 10.6, 0.4, 4.5)
  const vase = new T.Mesh(new T.LatheGeometry([
    new T.Vector2(0.49, 0), new T.Vector2(0.74, 0.38), new T.Vector2(0.78, 0.8),
    new T.Vector2(0.56, 1.16), new T.Vector2(0.35, 1.43), new T.Vector2(0.37, 1.91), new T.Vector2(0.55, 2.03),
  ], 24), copper)
  vase.position.y = 0.23
  monument.add(vase)
  const handle = new T.Mesh(new T.TorusGeometry(0.54, 0.065, 7, 20, Math.PI * 1.14), copper)
  handle.position.set(0.51, 1.55, 0)
  monument.add(handle)
  sign(monument, ['erzincan  ♥'], 9.3, 1.45, 0, 0.9, 1.5,
    { color: '#f9c997', fill: '', size: 120 })

  const railway = crossing(scene, blocks)
  blocks.draw()
  trees(scene)
  const skyLight = new T.HemisphereLight('#b9cff7', '#7e5650', 2.15)
  const sun = new T.DirectionalLight('#ffc992', 2.25)
  sun.position.set(-42, 52, 24)
  const fill = new T.DirectionalLight('#94b8ff', 1.1)
  fill.position.set(29, 32, -85)
  scene.add(skyLight, sun, fill)

  return railway
}
