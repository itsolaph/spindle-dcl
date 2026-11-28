import {
  ColliderLayer,
  Entity,
  InputAction,
  Material,
  MeshCollider,
  MeshRenderer,
  PointerEventType,
  PointerEvents,
  Transform,
  engine
} from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { ARENA_CENTER, LEG_ORBIT_RADIUS, LegTarget, Vec2 } from './logic'

export interface StriderLeg {
  id: number
  basePos: Vec2
  bound: boolean
  footEntity: Entity
  tibiaEntity: Entity
  kneeEntity: Entity
  femurEntity: Entity
  ringEntity: Entity
  telegraphEntity: Entity
  chainRingEntity: Entity
  anchorCableEntity: Entity
  liftHeight: number
  stompState: 'idle' | 'telegraph' | 'slam' | 'recover'
  stompTimer: number
}

export class StriderBoss {
  public bodyRoot: Entity
  public eyeEntity: Entity
  public haloRings: Entity[] = []
  public legs: StriderLeg[] = []

  // Shockwave expanding ring (16 radial segments forming a clean jumpable ring)
  private shockwaveSegs: Entity[] = []
  public shockwaveActive = false
  public shockwaveRadius = 0
  public shockwaveHitThisWave = false

  // Finale bridge & crown core
  private bridgeDeck: Entity
  private bridgeRails: Entity[] = []
  public crownCore: Entity
  private shards: { entity: Entity; vel: Vector3 }[] = []

  // Topple state
  public toppleProgress = 0
  private bodyBaseY = 21.5
  private crownShattered = false

  constructor() {
    // 1. Central Monolith Body (30m-tall silhouette)
    this.bodyRoot = engine.addEntity()
    Transform.create(this.bodyRoot, {
      position: Vector3.create(ARENA_CENTER.x, this.bodyBaseY, ARENA_CENTER.z),
      scale: Vector3.One()
    })

    const torso = engine.addEntity()
    Transform.create(torso, {
      parent: this.bodyRoot,
      position: Vector3.create(0, 0, 0),
      scale: Vector3.create(6.8, 8.5, 6.8)
    })
    MeshRenderer.setCylinder(torso, 0.32, 0.55)
    Material.setPbrMaterial(torso, {
      albedoColor: Color4.create(0.08, 0.09, 0.13, 1),
      metallic: 0.88,
      roughness: 0.22
    })

    const spire = engine.addEntity()
    Transform.create(spire, {
      parent: this.bodyRoot,
      position: Vector3.create(0, 6.2, 0),
      scale: Vector3.create(3.2, 5.2, 3.2)
    })
    MeshRenderer.setCylinder(spire, 0.02, 0.5)
    Material.setPbrMaterial(spire, {
      albedoColor: Color4.create(0.85, 0.65, 0.22, 1),
      emissiveColor: Color3.create(0.85, 0.55, 0.12),
      emissiveIntensity: 0.8,
      metallic: 0.92,
      roughness: 0.18
    })

    // Glowing Cyclops Furnace Eye facing south toward spawn
    this.eyeEntity = engine.addEntity()
    Transform.create(this.eyeEntity, {
      parent: this.bodyRoot,
      position: Vector3.create(0, -0.4, -3.1),
      scale: Vector3.create(2.6, 2.6, 1.4)
    })
    MeshRenderer.setSphere(this.eyeEntity)
    Material.setPbrMaterial(this.eyeEntity, {
      albedoColor: Color4.create(1, 0.25, 0.12, 1),
      emissiveColor: Color3.create(1, 0.22, 0.08),
      emissiveIntensity: 4.5
    })

    // 3 Rotating Halo Rings above crown
    for (let r = 0; r < 3; r++) {
      const ring = engine.addEntity()
      Transform.create(ring, {
        parent: this.bodyRoot,
        position: Vector3.create(0, 4.5 + r * 1.4, 0),
        scale: Vector3.create(7.5 - r * 1.5, 0.28, 7.5 - r * 1.5)
      })
      MeshRenderer.setBox(ring)
      Material.setPbrMaterial(ring, {
        albedoColor: Color4.create(0.95, 0.72, 0.24, 1),
        emissiveColor: Color3.create(0.95, 0.68, 0.18),
        emissiveIntensity: 1.6,
        metallic: 0.9,
        roughness: 0.2
      })
      this.haloRings.push(ring)
    }

    // 2. Build 3 Colossal Tripod Legs at 120° intervals
    // Leg 0 is front-left, Leg 1 is front-right, Leg 2 is back-center
    const anglesDeg = [215, 325, 90]
    for (let i = 0; i < 3; i++) {
      const rad = (anglesDeg[i] * Math.PI) / 180
      const lx = ARENA_CENTER.x + Math.cos(rad) * LEG_ORBIT_RADIUS
      const lz = ARENA_CENTER.z + Math.sin(rad) * LEG_ORBIT_RADIUS
      this.legs.push(this.createLeg(i, { x: lx, z: lz }))
    }

    // 3. Shockwave Ring Pool (20 emissive arc segments)
    for (let s = 0; s < 20; s++) {
      const seg = engine.addEntity()
      Transform.create(seg, {
        position: Vector3.create(32, -20, 32),
        scale: Vector3.create(1, 0.45, 0.5)
      })
      MeshRenderer.setBox(seg)
      Material.setPbrMaterial(seg, {
        albedoColor: Color4.create(1, 0.28, 0.12, 1),
        emissiveColor: Color3.create(1, 0.24, 0.08),
        emissiveIntensity: 4.0
      })
      this.shockwaveSegs.push(seg)
    }

    // 4. Finale Walkable Spine Bridge (hidden underground until Strider topples)
    this.bridgeDeck = engine.addEntity()
    Transform.create(this.bridgeDeck, {
      position: Vector3.create(ARENA_CENTER.x, -20, 23.5),
      rotation: Quaternion.fromEulerDegrees(-16.5, 0, 0),
      scale: Vector3.create(4.8, 0.6, 17.5)
    })
    MeshRenderer.setBox(this.bridgeDeck)
    MeshCollider.setBox(this.bridgeDeck, ColliderLayer.CL_PHYSICS)
    Material.setPbrMaterial(this.bridgeDeck, {
      albedoColor: Color4.create(0.14, 0.13, 0.17, 1),
      emissiveColor: Color3.create(0.85, 0.62, 0.18),
      emissiveIntensity: 0.45,
      metallic: 0.75,
      roughness: 0.3
    })

    for (const side of [-2.25, 2.25]) {
      const rail = engine.addEntity()
      Transform.create(rail, {
        position: Vector3.create(ARENA_CENTER.x + side, -20, 23.5),
        rotation: Quaternion.fromEulerDegrees(-16.5, 0, 0),
        scale: Vector3.create(0.28, 0.9, 17.5)
      })
      MeshRenderer.setBox(rail)
      Material.setPbrMaterial(rail, {
        albedoColor: Color4.create(1, 0.82, 0.28, 1),
        emissiveColor: Color3.create(1, 0.78, 0.22),
        emissiveIntensity: 2.5
      })
      this.bridgeRails.push(rail)
    }

    // 5. Shatterable Crown Core (at summit of bridge: 32, 5.8, 32)
    this.crownCore = engine.addEntity()
    Transform.create(this.crownCore, {
      position: Vector3.create(ARENA_CENTER.x, -20, ARENA_CENTER.z),
      scale: Vector3.create(2.8, 2.8, 2.8)
    })
    MeshRenderer.setSphere(this.crownCore)
    MeshCollider.setSphere(this.crownCore, ColliderLayer.CL_POINTER)
    Material.setPbrMaterial(this.crownCore, {
      albedoColor: Color4.create(1, 0.9, 0.38, 1),
      emissiveColor: Color3.create(1, 0.82, 0.2),
      emissiveIntensity: 5.5
    })
    PointerEvents.create(this.crownCore, {
      pointerEvents: [
        {
          eventType: PointerEventType.PET_DOWN,
          eventInfo: {
            button: InputAction.IA_PRIMARY,
            hoverText: 'SHATTER THE CROWN',
            maxDistance: 10
          }
        }
      ]
    })

    // 6. 24 Victory Explosion Shards
    for (let k = 0; k < 24; k++) {
      const shard = engine.addEntity()
      Transform.create(shard, {
        position: Vector3.create(32, -30, 32),
        scale: Vector3.create(0.65, 1.4, 0.65)
      })
      MeshRenderer.setBox(shard)
      Material.setPbrMaterial(shard, {
        albedoColor: Color4.create(1, 0.84, 0.28, 1),
        emissiveColor: Color3.create(1, 0.78, 0.2),
        emissiveIntensity: 4.0
      })
      const a = (k / 24) * Math.PI * 2
      const speed = 5 + (k % 4) * 2.5
      this.shards.push({
        entity: shard,
        vel: Vector3.create(Math.cos(a) * speed, 7 + (k % 5) * 2.2, Math.sin(a) * speed)
      })
    }
  }

  private createLeg(id: number, pos: Vec2): StriderLeg {
    // Ground target ring (guides player visually around each leg)
    const ringEntity = engine.addEntity()
    Transform.create(ringEntity, {
      position: Vector3.create(pos.x, 0.09, pos.z),
      scale: Vector3.create(7.4, 0.05, 7.4)
    })
    MeshRenderer.setCylinder(ringEntity, 0.5, 0.5)
    Material.setPbrMaterial(ringEntity, {
      albedoColor: Color4.create(0.95, 0.75, 0.2, 0.35),
      emissiveColor: Color3.create(1, 0.76, 0.18),
      emissiveIntensity: 1.4
    })

    // Red stomp telegraph disc (hidden until telegraphing)
    const telegraphEntity = engine.addEntity()
    Transform.create(telegraphEntity, {
      position: Vector3.create(pos.x, -5, pos.z),
      scale: Vector3.create(8.4, 0.06, 8.4)
    })
    MeshRenderer.setCylinder(telegraphEntity, 0.5, 0.5)
    Material.setPbrMaterial(telegraphEntity, {
      albedoColor: Color4.create(1, 0.14, 0.08, 0.65),
      emissiveColor: Color3.create(1, 0.12, 0.05),
      emissiveIntensity: 3.5
    })

    // Foot pad
    const footEntity = engine.addEntity()
    Transform.create(footEntity, {
      position: Vector3.create(pos.x, 0.8, pos.z),
      scale: Vector3.create(3.2, 1.6, 3.2)
    })
    MeshRenderer.setCylinder(footEntity, 0.38, 0.55)
    MeshCollider.setCylinder(footEntity, 0.38, 0.55, ColliderLayer.CL_PHYSICS)
    Material.setPbrMaterial(footEntity, {
      albedoColor: Color4.create(0.11, 0.12, 0.17, 1),
      metallic: 0.85,
      roughness: 0.25
    })

    // Lower tibia column
    const tibiaEntity = engine.addEntity()
    Transform.create(tibiaEntity, {
      position: Vector3.create(pos.x, 6.8, pos.z),
      scale: Vector3.create(1.55, 11.5, 1.55)
    })
    MeshRenderer.setBox(tibiaEntity)
    Material.setPbrMaterial(tibiaEntity, {
      albedoColor: Color4.create(0.13, 0.14, 0.19, 1),
      metallic: 0.85,
      roughness: 0.25
    })

    // Glowing knee joint
    const kneeEntity = engine.addEntity()
    Transform.create(kneeEntity, {
      position: Vector3.create(pos.x, 12.6, pos.z),
      scale: Vector3.create(2.2, 2.2, 2.2)
    })
    MeshRenderer.setSphere(kneeEntity)
    Material.setPbrMaterial(kneeEntity, {
      albedoColor: Color4.create(1, 0.35, 0.14, 1),
      emissiveColor: Color3.create(1, 0.32, 0.1),
      emissiveIntensity: 2.6
    })

    // Upper femur strut connecting knee to central monolith body
    const femurEntity = engine.addEntity()
    Transform.create(femurEntity, {
      position: Vector3.create((pos.x + ARENA_CENTER.x) / 2, 17, (pos.z + ARENA_CENTER.z) / 2),
      scale: Vector3.create(1.3, 1.3, 12)
    })
    MeshRenderer.setBox(femurEntity)
    Material.setPbrMaterial(femurEntity, {
      albedoColor: Color4.create(0.1, 0.11, 0.15, 1),
      metallic: 0.82,
      roughness: 0.28
    })

    // Golden cinch ring (appears when leg is bound)
    const chainRingEntity = engine.addEntity()
    Transform.create(chainRingEntity, {
      position: Vector3.create(pos.x, -10, pos.z),
      scale: Vector3.create(3.8, 0.65, 3.8)
    })
    MeshRenderer.setCylinder(chainRingEntity, 0.5, 0.5)
    Material.setPbrMaterial(chainRingEntity, {
      albedoColor: Color4.create(1, 0.88, 0.32, 1),
      emissiveColor: Color3.create(1, 0.82, 0.22),
      emissiveIntensity: 4.5
    })

    // Golden anchor cable from bound leg outward to arena floor
    const anchorCableEntity = engine.addEntity()
    Transform.create(anchorCableEntity, {
      position: Vector3.create(pos.x, -10, pos.z),
      scale: Vector3.create(0.32, 0.32, 8.5)
    })
    MeshRenderer.setBox(anchorCableEntity)
    Material.setPbrMaterial(anchorCableEntity, {
      albedoColor: Color4.create(1, 0.88, 0.32, 1),
      emissiveColor: Color3.create(1, 0.8, 0.2),
      emissiveIntensity: 4.0
    })

    const leg: StriderLeg = {
      id,
      basePos: pos,
      bound: false,
      footEntity,
      tibiaEntity,
      kneeEntity,
      femurEntity,
      ringEntity,
      telegraphEntity,
      chainRingEntity,
      anchorCableEntity,
      liftHeight: 0,
      stompState: 'idle',
      stompTimer: 0
    }
    this.syncLegGeometry(leg, this.bodyBaseY)
    return leg
  }

  public getTargets(): LegTarget[] {
    return this.legs.map((l) => ({ id: l.id, x: l.basePos.x, z: l.basePos.z, bound: l.bound }))
  }

  public bindLeg(legId: number): void {
    const leg = this.legs[legId]
    if (!leg || leg.bound) return
    leg.bound = true
    leg.stompState = 'idle'
    leg.liftHeight = 0

    // Hide telegraph, turn knee & target ring radiant gold, show golden cinch cable
    Transform.getMutable(leg.telegraphEntity).position = Vector3.create(leg.basePos.x, -5, leg.basePos.z)
    Material.setPbrMaterial(leg.kneeEntity, {
      albedoColor: Color4.create(1, 0.88, 0.32, 1),
      emissiveColor: Color3.create(1, 0.82, 0.22),
      emissiveIntensity: 4.0
    })
    Material.setPbrMaterial(leg.ringEntity, {
      albedoColor: Color4.create(1, 0.86, 0.3, 0.8),
      emissiveColor: Color3.create(1, 0.82, 0.25),
      emissiveIntensity: 3.5
    })
    Transform.getMutable(leg.chainRingEntity).position = Vector3.create(leg.basePos.x, 2.2, leg.basePos.z)

    // Anchor cable slanting down from leg to outer sanctuary floor
    const dx = leg.basePos.x - ARENA_CENTER.x
    const dz = leg.basePos.z - ARENA_CENTER.z
    const d = Math.hypot(dx, dz) || 1
    const ox = leg.basePos.x + (dx / d) * 3.8
    const oz = leg.basePos.z + (dz / d) * 3.8
    const yaw = (Math.atan2(dx, dz) * 180) / Math.PI
    const cableTr = Transform.getMutable(leg.anchorCableEntity)
    cableTr.position = Vector3.create(ox, 1.3, oz)
    cableTr.rotation = Quaternion.fromEulerDegrees(16, yaw, 0)
  }

  public updateLegWrapHighlight(legId: number, ratio: number): void {
    const leg = this.legs[legId]
    if (!leg || leg.bound) return
    const intensity = 1.2 + Math.min(1, ratio) * 3.6
    Material.setPbrMaterial(leg.ringEntity, {
      albedoColor: Color4.create(1, 0.78 + ratio * 0.18, 0.2, 0.35 + ratio * 0.45),
      emissiveColor: Color3.create(1, 0.78, 0.2),
      emissiveIntensity: intensity
    })
  }

  public spawnShockwave(): void {
    this.shockwaveActive = true
    this.shockwaveRadius = 2.0
    this.shockwaveHitThisWave = false
  }

  public updateShockwave(dt: number, speed: number): void {
    if (!this.shockwaveActive) return
    this.shockwaveRadius += speed * dt
    if (this.shockwaveRadius > 26.5) {
      this.shockwaveActive = false
      for (const seg of this.shockwaveSegs) {
        Transform.getMutable(seg).position = Vector3.create(32, -20, 32)
      }
      return
    }
    const count = this.shockwaveSegs.length
    const chord = (2 * Math.PI * this.shockwaveRadius) / count + 0.35
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2
      const sx = ARENA_CENTER.x + Math.cos(a) * this.shockwaveRadius
      const sz = ARENA_CENTER.z + Math.sin(a) * this.shockwaveRadius
      const tr = Transform.getMutable(this.shockwaveSegs[i])
      tr.position = Vector3.create(sx, 0.42, sz)
      tr.rotation = Quaternion.fromEulerDegrees(0, (-a * 180) / Math.PI, 0)
      tr.scale = Vector3.create(0.45, 0.65, chord)
    }
  }

  public updateVisuals(time: number, playerPos: Vec2, boundCount: number, phase: string, dt: number): void {
    // Rotate crown halo rings
    for (let r = 0; r < this.haloRings.length; r++) {
      const dir = r % 2 === 0 ? 1 : -1
      const tr = Transform.getMutable(this.haloRings[r])
      tr.rotation = Quaternion.fromEulerDegrees(0, time * (28 + r * 16) * dir, 0)
    }

    if (phase === 'fighting' || phase === 'idle') {
      // Subtle breathing + lower body as legs get bound
      const targetY = this.bodyBaseY - boundCount * 2.2 + Math.sin(time * 2.1) * 0.65
      const bodyTr = Transform.getMutable(this.bodyRoot)
      bodyTr.position = Vector3.create(ARENA_CENTER.x, targetY, ARENA_CENTER.z)

      // Smoothly turn body eye toward player
      const yaw = (Math.atan2(ARENA_CENTER.x - playerPos.x, ARENA_CENTER.z - playerPos.z) * 180) / Math.PI
      bodyTr.rotation = Quaternion.fromEulerDegrees(0, yaw, 0)

      for (const leg of this.legs) {
        this.syncLegGeometry(leg, targetY)
      }
    } else if (phase === 'toppling') {
      this.toppleProgress = Math.min(1, this.toppleProgress + dt / 2.3)
      const ease = this.toppleProgress * this.toppleProgress
      const y = (this.bodyBaseY - 6.6) * (1 - ease) + 3.2 * ease
      const tilt = ease * 78
      const bodyTr = Transform.getMutable(this.bodyRoot)
      bodyTr.position = Vector3.create(ARENA_CENTER.x, y, ARENA_CENTER.z)
      bodyTr.rotation = Quaternion.fromEulerDegrees(tilt, 0, 0)
      for (const leg of this.legs) {
        this.syncLegGeometry(leg, y)
      }
    } else if (phase === 'bridge') {
      // Reveal walkable Golden Spine Bridge + pulsing Crown Core
      Transform.getMutable(this.bridgeDeck).position = Vector3.create(ARENA_CENTER.x, 2.55, 23.5)
      Transform.getMutable(this.bridgeRails[0]).position = Vector3.create(ARENA_CENTER.x - 2.25, 3.05, 23.5)
      Transform.getMutable(this.bridgeRails[1]).position = Vector3.create(ARENA_CENTER.x + 2.25, 3.05, 23.5)

      const pulse = 2.6 + Math.sin(time * 6) * 0.35
      const coreTr = Transform.getMutable(this.crownCore)
      coreTr.position = Vector3.create(ARENA_CENTER.x, 6.1, ARENA_CENTER.z)
      coreTr.scale = Vector3.create(pulse, pulse, pulse)
    } else if (phase === 'victory') {
      // Animate golden victory shards flying outward
      for (const s of this.shards) {
        const tr = Transform.getMutable(s.entity)
        s.vel = Vector3.create(s.vel.x, s.vel.y - 9.5 * dt, s.vel.z)
        tr.position = Vector3.create(
          tr.position.x + s.vel.x * dt,
          Math.max(0.4, tr.position.y + s.vel.y * dt),
          tr.position.z + s.vel.z * dt
        )
        tr.rotation = Quaternion.fromEulerDegrees(time * 180, time * 140, 0)
      }
    }
  }

  public triggerCrownShatter(): void {
    if (this.crownShattered) return
    this.crownShattered = true
    Transform.getMutable(this.crownCore).position = Vector3.create(32, -20, 32)
    Transform.getMutable(this.bodyRoot).position = Vector3.create(32, -35, 32)
    for (const s of this.shards) {
      Transform.getMutable(s.entity).position = Vector3.create(ARENA_CENTER.x, 6.2, ARENA_CENTER.z)
    }
  }

  public syncLegGeometry(leg: StriderLeg, bodyY: number): void {
    const lift = leg.liftHeight
    const footY = 0.8 + lift
    const kneeY = 12.6 + lift * 0.65

    Transform.getMutable(leg.footEntity).position = Vector3.create(leg.basePos.x, footY, leg.basePos.z)
    Transform.getMutable(leg.tibiaEntity).position = Vector3.create(
      leg.basePos.x,
      (footY + kneeY) / 2,
      leg.basePos.z
    )
    Transform.getMutable(leg.kneeEntity).position = Vector3.create(leg.basePos.x, kneeY, leg.basePos.z)

    // Femur connects knee -> central body
    const dx = ARENA_CENTER.x - leg.basePos.x
    const dy = bodyY - 2.0 - kneeY
    const dz = ARENA_CENTER.z - leg.basePos.z
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz)
    const mx = (leg.basePos.x + ARENA_CENTER.x) / 2
    const my = (kneeY + bodyY - 2.0) / 2
    const mz = (leg.basePos.z + ARENA_CENTER.z) / 2

    const yaw = (Math.atan2(dx, dz) * 180) / Math.PI
    const horiz = Math.sqrt(dx * dx + dz * dz)
    const pitch = (-Math.atan2(dy, horiz) * 180) / Math.PI

    const femurTr = Transform.getMutable(leg.femurEntity)
    femurTr.position = Vector3.create(mx, my, mz)
    femurTr.rotation = Quaternion.fromEulerDegrees(pitch, yaw, 0)
    femurTr.scale = Vector3.create(1.3, 1.3, len)
  }

  public reset(): void {
    this.toppleProgress = 0
    this.crownShattered = false
    this.shockwaveActive = false
    for (const seg of this.shockwaveSegs) {
      Transform.getMutable(seg).position = Vector3.create(32, -20, 32)
    }
    Transform.getMutable(this.bridgeDeck).position = Vector3.create(ARENA_CENTER.x, -20, 23.5)
    Transform.getMutable(this.bridgeRails[0]).position = Vector3.create(ARENA_CENTER.x - 2.25, -20, 23.5)
    Transform.getMutable(this.bridgeRails[1]).position = Vector3.create(ARENA_CENTER.x + 2.25, -20, 23.5)
    Transform.getMutable(this.crownCore).position = Vector3.create(ARENA_CENTER.x, -20, ARENA_CENTER.z)
    for (let k = 0; k < this.shards.length; k++) {
      const a = (k / 24) * Math.PI * 2
      const speed = 5 + (k % 4) * 2.5
      this.shards[k].vel = Vector3.create(Math.cos(a) * speed, 7 + (k % 5) * 2.2, Math.sin(a) * speed)
      Transform.getMutable(this.shards[k].entity).position = Vector3.create(32, -30, 32)
    }
    for (const leg of this.legs) {
      leg.bound = false
      leg.liftHeight = 0
      leg.stompState = 'idle'
      leg.stompTimer = 0
      Transform.getMutable(leg.telegraphEntity).position = Vector3.create(leg.basePos.x, -5, leg.basePos.z)
      Transform.getMutable(leg.chainRingEntity).position = Vector3.create(leg.basePos.x, -10, leg.basePos.z)
      Transform.getMutable(leg.anchorCableEntity).position = Vector3.create(leg.basePos.x, -10, leg.basePos.z)
      Material.setPbrMaterial(leg.kneeEntity, {
        albedoColor: Color4.create(1, 0.35, 0.14, 1),
        emissiveColor: Color3.create(1, 0.32, 0.1),
        emissiveIntensity: 2.6
      })
      Material.setPbrMaterial(leg.ringEntity, {
        albedoColor: Color4.create(0.95, 0.75, 0.2, 0.35),
        emissiveColor: Color3.create(1, 0.76, 0.18),
        emissiveIntensity: 1.4
      })
      this.syncLegGeometry(leg, this.bodyBaseY)
    }
  }
}
