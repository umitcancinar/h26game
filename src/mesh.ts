import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const unitBox = new T.BoxGeometry()
const rounds = new Map<string, T.BufferGeometry>()
const paints = new Map<string, T.MeshStandardMaterial>()

export function paint(color: string, metalness = 0, roughness = 0.78) {
  const key = [color, metalness, roughness].join(':')
  const existing = paints.get(key)
  if (existing) return existing
  const material = new T.MeshStandardMaterial({ color, metalness, roughness })
  paints.set(key, material)
  return material
}

export function glow(color: string) {
  return new T.MeshBasicMaterial({ color })
}

export function box(parent: T.Object3D, mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
  const mesh = new T.Mesh(unitBox, mat)
  mesh.position.set(x, y, z)
  mesh.scale.set(w, h, d)
  parent.add(mesh)
  return mesh
}

export function rounded(parent: T.Object3D, mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, radius = 0.08) {
  const key = [w, h, d, radius].join(':')
  let geometry = rounds.get(key)
  if (!geometry) {
    geometry = new RoundedBoxGeometry(w, h, d, 2, radius)
    rounds.set(key, geometry)
  }
  const mesh = new T.Mesh(geometry, mat)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

export function sphere(parent: T.Object3D, mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
  const geometry = new T.SphereGeometry(1, 10, 7)
  const mesh = new T.Mesh(geometry, mat)
  mesh.position.set(x, y, z)
  mesh.scale.set(w, h, d)
  parent.add(mesh)
  return mesh
}

export function rod(parent: T.Object3D, mat: T.Material, from: T.Vector3, to: T.Vector3, radius: number) {
  const delta = to.clone().sub(from)
  const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius, delta.length(), 8), mat)
  mesh.position.copy(from).addScaledVector(delta, 0.5)
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize())
  parent.add(mesh)
  return mesh
}

export function canvasMap(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Çizim yüzeyi oluşturulamadı.')
  draw(ctx)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function sign(
  parent: T.Object3D, lines: string[], width: number, height: number, x: number, y: number, z: number,
  { angle = 0, color = '#fff4df', fill = '#17273c', size = 52 } = {},
) {
  const map = canvasMap(1024, 256, ctx => {
    if (fill) {
      ctx.fillStyle = fill
      ctx.fillRect(0, 0, 1024, 256)
    }
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const spacing = size * 1.2
    lines.forEach((line, i) => {
      ctx.font = `bold ${i ? size * 0.7 : size}px Arial`
      ctx.fillText(line, 512, 128 + (i - (lines.length - 1) / 2) * spacing, 980)
    })
  })
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshBasicMaterial({ map, transparent: !fill, alphaTest: fill ? 0 : 0.32, side: T.DoubleSide }),
  )
  mesh.position.set(x, y, z)
  mesh.rotation.y = angle
  parent.add(mesh)
  return mesh
}

export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

type Spec = { x: number; y: number; z: number; w: number; h: number; d: number; rotation: number }

export function blockSet(parent: T.Object3D) {
  const blocks = new Map<T.Material, Spec[]>()
  return {
    add(mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, rotation = 0) {
      const list = blocks.get(mat) ?? []
      list.push({ x, y, z, w, h, d, rotation })
      blocks.set(mat, list)
    },
    draw() {
      const dummy = new T.Object3D()
      for (const [mat, list] of blocks) {
        const mesh = new T.InstancedMesh(unitBox, mat, list.length)
        list.forEach(({ x, y, z, w, h, d, rotation }, index) => {
          dummy.position.set(x, y, z)
          dummy.rotation.y = rotation
          dummy.scale.set(w, h, d)
          dummy.updateMatrix()
          mesh.setMatrixAt(index, dummy.matrix)
        })
        mesh.instanceMatrix.needsUpdate = true
        mesh.computeBoundingSphere()
        parent.add(mesh)
      }
    },
  }
}

export function attachBatch(parent: T.Group) {
  const matrix = new T.Matrix4()
  const inverse = new T.Matrix4()
  parent.updateWorldMatrix(true, true)
  inverse.copy(parent.matrixWorld).invert()
  const batches = new Map<string, T.Mesh[]>()
  parent.traverse(object => {
    if (!(object instanceof T.Mesh) || Array.isArray(object.material) || object.material.transparent) return
    const key = object.geometry.uuid + object.material.uuid
    const list = batches.get(key) ?? []
    list.push(object)
    batches.set(key, list)
  })
  for (const list of batches.values()) {
    if (list.length < 3) continue
    const group = new T.InstancedMesh(list[0].geometry, list[0].material, list.length)
    list.forEach((mesh, i) => {
      matrix.multiplyMatrices(inverse, mesh.matrixWorld)
      group.setMatrixAt(i, matrix)
      mesh.removeFromParent()
    })
    group.computeBoundingSphere()
    parent.add(group)
  }
}
