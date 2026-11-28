import { Material, MeshRenderer, Transform, engine, Entity } from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { TRAIL_MAX_POINTS, Vec2 } from './logic'

export class ThreadRenderer {
  private segments: Entity[] = []
  private headOrb: Entity

  constructor() {
    for (let i = 0; i < TRAIL_MAX_POINTS; i++) {
      const seg = engine.addEntity()
      Transform.create(seg, {
        position: Vector3.create(32, -20, 32),
        scale: Vector3.create(0.01, 0.01, 0.01)
      })
      MeshRenderer.setBox(seg)
      Material.setPbrMaterial(seg, {
        albedoColor: Color4.create(1, 0.86, 0.32, 1),
        emissiveColor: Color3.create(1, 0.78, 0.18),
        emissiveIntensity: 3.4,
        metallic: 0.2,
        roughness: 0.2
      })
      this.segments.push(seg)
    }

    this.headOrb = engine.addEntity()
    Transform.create(this.headOrb, {
      position: Vector3.create(32, -20, 32),
      scale: Vector3.create(0.35, 0.35, 0.35)
    })
    MeshRenderer.setSphere(this.headOrb)
    Material.setPbrMaterial(this.headOrb, {
      albedoColor: Color4.create(1, 0.95, 0.6, 1),
      emissiveColor: Color3.create(1, 0.85, 0.3),
      emissiveIntensity: 4.0
    })
  }

  public sync(points: Vec2[], playerPos: Vec2, active: boolean): void {
    if (!active || points.length === 0) {
      this.hideAll()
      return
    }

    // Draw segments between consecutive trail points, plus live segment to player
    const allPts: Vec2[] = [...points, playerPos]
    const segCount = Math.min(allPts.length - 1, this.segments.length)

    for (let i = 0; i < segCount; i++) {
      const a = allPts[i]
      const b = allPts[i + 1]
      const dx = b.x - a.x
      const dz = b.z - a.z
      const len = Math.sqrt(dx * dx + dz * dz)
      if (len < 0.05) {
        Transform.getMutable(this.segments[i]).position = Vector3.create(32, -20, 32)
        continue
      }
      const mx = (a.x + b.x) / 2
      const mz = (a.z + b.z) / 2
      const yaw = (Math.atan2(dx, dz) * 180) / Math.PI
      const ageRatio = (i + 1) / Math.max(1, segCount)
      const thickness = 0.12 + ageRatio * 0.12

      const tr = Transform.getMutable(this.segments[i])
      tr.position = Vector3.create(mx, 0.28, mz)
      tr.rotation = Quaternion.fromEulerDegrees(0, yaw, 0)
      tr.scale = Vector3.create(thickness, 0.14, len + 0.08)
    }

    for (let i = segCount; i < this.segments.length; i++) {
      Transform.getMutable(this.segments[i]).position = Vector3.create(32, -20, 32)
    }

    const headTr = Transform.getMutable(this.headOrb)
    headTr.position = Vector3.create(playerPos.x, 0.32, playerPos.z)
  }

  public hideAll(): void {
    for (let i = 0; i < this.segments.length; i++) {
      Transform.getMutable(this.segments[i]).position = Vector3.create(32, -20, 32)
    }
    Transform.getMutable(this.headOrb).position = Vector3.create(32, -20, 32)
  }
}
