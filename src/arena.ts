import { ColliderLayer, Material, MeshCollider, MeshRenderer, Transform, engine } from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { ARENA_CENTER, ARENA_RADIUS } from './logic'

export function buildArena(): void {
  // Base obsidian sanctuary floor (64m x 64m)
  const floor = engine.addEntity()
  Transform.create(floor, {
    position: Vector3.create(ARENA_CENTER.x, -0.25, ARENA_CENTER.z),
    scale: Vector3.create(64, 0.5, 64)
  })
  MeshRenderer.setBox(floor)
  MeshCollider.setBox(floor, ColliderLayer.CL_PHYSICS)
  Material.setPbrMaterial(floor, {
    albedoColor: Color4.create(0.07, 0.08, 0.11, 1),
    metallic: 0.25,
    roughness: 0.78
  })

  // Raised octagonal inner combat stone slab
  const slab = engine.addEntity()
  Transform.create(slab, {
    position: Vector3.create(ARENA_CENTER.x, 0.02, ARENA_CENTER.z),
    scale: Vector3.create(ARENA_RADIUS * 2, 0.08, ARENA_RADIUS * 2)
  })
  MeshRenderer.setCylinder(slab, 0.5, 0.5)
  Material.setPbrMaterial(slab, {
    albedoColor: Color4.create(0.11, 0.12, 0.16, 1),
    metallic: 0.35,
    roughness: 0.65
  })

  // Subtle inlaid golden compass ring at center
  const centerSeal = engine.addEntity()
  Transform.create(centerSeal, {
    position: Vector3.create(ARENA_CENTER.x, 0.07, ARENA_CENTER.z),
    scale: Vector3.create(7.2, 0.04, 7.2)
  })
  MeshRenderer.setCylinder(centerSeal, 0.5, 0.5)
  Material.setPbrMaterial(centerSeal, {
    albedoColor: Color4.create(0.18, 0.14, 0.08, 1),
    emissiveColor: Color3.create(0.85, 0.58, 0.15),
    emissiveIntensity: 0.45,
    metallic: 0.85,
    roughness: 0.25
  })

  // 16 monolithic sanctuary pillars + glowing bronze braziers ringing the arena
  const pillarCount = 16
  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * Math.PI * 2
    const px = ARENA_CENTER.x + Math.cos(angle) * (ARENA_RADIUS + 1.5)
    const pz = ARENA_CENTER.z + Math.sin(angle) * (ARENA_RADIUS + 1.5)

    // Pillar shaft
    const pillar = engine.addEntity()
    const h = i % 2 === 0 ? 11 : 7.5
    Transform.create(pillar, {
      position: Vector3.create(px, h / 2, pz),
      rotation: Quaternion.fromEulerDegrees(0, (-angle * 180) / Math.PI, 0),
      scale: Vector3.create(2.2, h, 2.2)
    })
    MeshRenderer.setBox(pillar)
    MeshCollider.setBox(pillar, ColliderLayer.CL_PHYSICS)
    Material.setPbrMaterial(pillar, {
      albedoColor: Color4.create(0.1, 0.11, 0.15, 1),
      metallic: 0.4,
      roughness: 0.65
    })

    // Glowing brazier beacon on top
    const flame = engine.addEntity()
    Transform.create(flame, {
      position: Vector3.create(px, h + 0.65, pz),
      scale: Vector3.create(0.95, 0.95, 0.95)
    })
    MeshRenderer.setSphere(flame)
    Material.setPbrMaterial(flame, {
      albedoColor: Color4.create(1, 0.72, 0.25, 1),
      emissiveColor: Color3.create(1, 0.62, 0.15),
      emissiveIntensity: 2.2
    })

    // Low perimeter curb connecting pillars to frame the combat ring
    const nextAngle = ((i + 1) / pillarCount) * Math.PI * 2
    const nx = ARENA_CENTER.x + Math.cos(nextAngle) * (ARENA_RADIUS + 1.5)
    const nz = ARENA_CENTER.z + Math.sin(nextAngle) * (ARENA_RADIUS + 1.5)
    const mx = (px + nx) / 2
    const mz = (pz + nz) / 2
    const segLen = Math.hypot(nx - px, nz - pz)
    const wallYaw = (Math.atan2(nx - px, nz - pz) * 180) / Math.PI

    const curb = engine.addEntity()
    Transform.create(curb, {
      position: Vector3.create(mx, 0.85, mz),
      rotation: Quaternion.fromEulerDegrees(0, wallYaw, 0),
      scale: Vector3.create(0.9, 1.7, segLen)
    })
    MeshRenderer.setBox(curb)
    MeshCollider.setBox(curb, ColliderLayer.CL_PHYSICS)
    Material.setPbrMaterial(curb, {
      albedoColor: Color4.create(0.13, 0.14, 0.19, 1),
      metallic: 0.5,
      roughness: 0.55
    })
  }

  // Subtle golden entry runway stripes from spawn toward arena center
  for (let s = 0; s < 4; s++) {
    const strip = engine.addEntity()
    Transform.create(strip, {
      position: Vector3.create(ARENA_CENTER.x, 0.08, 10.5 + s * 2.2),
      scale: Vector3.create(1.8 - s * 0.15, 0.03, 0.35)
    })
    MeshRenderer.setBox(strip)
    Material.setPbrMaterial(strip, {
      albedoColor: Color4.create(1, 0.82, 0.35, 1),
      emissiveColor: Color3.create(1, 0.78, 0.22),
      emissiveIntensity: 1.8
    })
  }
}
