import { InputAction, PointerEventType, Transform, engine, inputSystem } from '@dcl/sdk/ecs'
import { Color4, Vector3 } from '@dcl/sdk/math'
import { ReactEcsRenderer } from '@dcl/sdk/react-ecs'
import { movePlayerTo } from '~system/RestrictedActions'
import { buildArena } from './arena'
import { initAudio, playSfx } from './audio'
import { StriderBoss } from './boss'
import {
  ARENA_CENTER,
  TRAIL_MAX_POINTS,
  TRAIL_MIN_STEP,
  Vec2,
  WRAP_BIND_RADIANS,
  computeLegWrapRadians,
  detectBoundLeg,
  dist2D,
  severTrailByStomp
} from './logic'
import { ThreadRenderer } from './thread'
import { HudState, renderHud } from './ui'

const MAX_HP = 5
const STOMP_RADIUS = 4.2
const TIME_LIMIT_SEC = 300

export function main() {
  buildArena()
  initAudio()

  const boss = new StriderBoss()
  const threadRenderer = new ThreadRenderer()

  let phase: HudState['phase'] = 'idle'
  let trail: Vec2[] = []
  let hp = MAX_HP
  let invulnTimer = 0
  let elapsedSec = 0
  let totalTime = 0
  let stompCooldown = 2.6
  let shockwaveCooldown = 6.5
  let threadsSevered = 0
  let bestWrapPercent = 0
  let bannerText = 'STEP FORWARD — RUN A LOOP AROUND A GLOWING LEG TO BIND IT'
  let bannerColor = Color4.create(1, 0.86, 0.35, 1)
  let bannerTimer = 0

  function setBanner(text: string, color: Color4, duration = 3.0) {
    bannerText = text
    bannerColor = color
    bannerTimer = duration
  }

  function resetMatch() {
    boss.reset()
    threadRenderer.hideAll()
    phase = 'idle'
    trail = []
    hp = MAX_HP
    invulnTimer = 0
    elapsedSec = 0
    stompCooldown = 2.6
    shockwaveCooldown = 6.5
    threadsSevered = 0
    bestWrapPercent = 0
    setBanner('STEP FORWARD — RUN A LOOP AROUND A GLOWING LEG TO BIND IT', Color4.create(1, 0.86, 0.35, 1), 0)
    void movePlayerTo({
      newRelativePosition: Vector3.create(32, 0.6, 9),
      cameraTarget: Vector3.create(32, 14, 32)
    })
  }

  function damagePlayer(reason: string) {
    if (invulnTimer > 0 || phase !== 'fighting') return
    hp = Math.max(0, hp - 1)
    invulnTimer = 1.35
    playSfx('player_hit', 0.95)
    setBanner(reason, Color4.create(1, 0.3, 0.2, 1), 2.0)
    if (hp <= 0) {
      phase = 'defeat'
      threadRenderer.hideAll()
    }
  }

  function completeVictory() {
    if (phase !== 'bridge') return
    phase = 'victory'
    boss.triggerCrownShatter()
    playSfx('victory', 1.0)
  }

  ReactEcsRenderer.setUiRenderer(() =>
    renderHud({
      phase,
      legsBound: boss.legs.filter((l) => l.bound).length,
      hp,
      maxHp: MAX_HP,
      elapsedSec,
      wrapPercent: bestWrapPercent,
      bannerText,
      bannerColor,
      threadsSevered,
      onRestart: resetMatch
    })
  )

  engine.addSystem((dt: number) => {
    const safeDt = Math.min(dt, 0.1)
    totalTime += safeDt
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - safeDt)
    if (bannerTimer > 0) {
      bannerTimer -= safeDt
      if (bannerTimer <= 0 && phase === 'fighting') {
        bannerText = ''
      }
    }

    const playerTr = Transform.getOrNull(engine.PlayerEntity)
    const playerPos: Vec2 = playerTr ? { x: playerTr.position.x, z: playerTr.position.z } : { x: 32, z: 9 }
    const playerY = playerTr ? playerTr.position.y : 0.8
    const boundCount = boss.legs.filter((l) => l.bound).length

    // 1. Auto-start fight as soon as player steps into sanctuary ring
    if (phase === 'idle') {
      if (playerPos.z > 12.2 || dist2D(playerPos, ARENA_CENTER) < 21.5) {
        phase = 'fighting'
        trail = [{ x: playerPos.x, z: playerPos.z }]
        setBanner('GOLDEN THREAD ACTIVE — CIRCLE A GLOWING LEG!', Color4.create(1, 0.86, 0.35, 1), 3.5)
      }
    }

    // 2. Active boss fight loop
    if (phase === 'fighting') {
      elapsedSec += safeDt
      if (elapsedSec >= TIME_LIMIT_SEC) {
        phase = 'defeat'
        threadRenderer.hideAll()
        return
      }

      // Sample golden thread trail
      const lastPt = trail[trail.length - 1]
      if (!lastPt || dist2D(lastPt, playerPos) >= TRAIL_MIN_STEP) {
        trail.push({ x: playerPos.x, z: playerPos.z })
        if (trail.length > TRAIL_MAX_POINTS) {
          trail.shift()
        }

        // Check if loop bound an unbound leg
        const boundLegId = detectBoundLeg(trail, boss.getTargets())
        if (boundLegId !== -1) {
          boss.bindLeg(boundLegId)
          trail = [{ x: playerPos.x, z: playerPos.z }]
          playSfx('leg_bind', 1.0)
          const nowBound = boss.legs.filter((l) => l.bound).length
          if (nowBound >= 3) {
            phase = 'toppling'
            threadRenderer.hideAll()
            playSfx('topple', 1.0)
            setBanner('ALL 3 LEGS BOUND — THE STRIDER FALLS!', Color4.create(1, 0.88, 0.32, 1), 3.0)
          } else {
            setBanner(
              `LEG BOUND (${nowBound}/3)! WATCH FOR SHOCKWAVES!`,
              Color4.create(1, 0.88, 0.32, 1),
              3.0
            )
          }
        }
      }

      // Live wrap progress feedback for nearest unbound leg
      let maxWrap = 0
      for (const leg of boss.legs) {
        if (leg.bound) continue
        const rad = computeLegWrapRadians(trail, leg.basePos)
        const pct = (rad / WRAP_BIND_RADIANS) * 100
        boss.updateLegWrapHighlight(leg.id, rad / WRAP_BIND_RADIANS)
        if (pct > maxWrap) maxWrap = pct
      }
      bestWrapPercent = maxWrap

      threadRenderer.sync(trail, playerPos, true)

      // Boss Stomp AI: pick nearest unbound leg to stomp & sever unclosed thread
      const anyStomping = boss.legs.some((l) => !l.bound && l.stompState !== 'idle')
      if (!anyStomping) {
        stompCooldown -= safeDt
        if (stompCooldown <= 0) {
          const unbound = boss.legs.filter((l) => !l.bound)
          if (unbound.length > 0) {
            unbound.sort((a, b) => dist2D(a.basePos, playerPos) - dist2D(b.basePos, playerPos))
            const chosen = unbound[0]
            chosen.stompState = 'telegraph'
            chosen.stompTimer = boundCount === 2 ? 1.1 : 1.35
            playSfx('stomp_warn', 0.85)
          }
        }
      }

      for (const leg of boss.legs) {
        if (leg.bound || leg.stompState === 'idle') continue
        if (leg.stompState === 'telegraph') {
          leg.stompTimer -= safeDt
          leg.liftHeight = Math.min(6.0, leg.liftHeight + safeDt * 6.5)
          Transform.getMutable(leg.telegraphEntity).position = Vector3.create(leg.basePos.x, 0.11, leg.basePos.z)
          if (leg.stompTimer <= 0) {
            leg.stompState = 'slam'
            leg.stompTimer = 0.22
          }
        } else if (leg.stompState === 'slam') {
          leg.stompTimer -= safeDt
          leg.liftHeight = Math.max(0, leg.liftHeight - safeDt * 34)
          if (leg.stompTimer <= 0) {
            leg.liftHeight = 0
            Transform.getMutable(leg.telegraphEntity).position = Vector3.create(leg.basePos.x, -5, leg.basePos.z)
            playSfx('stomp_impact', 0.95)

            // Sever thread if stomp hits active golden trail
            const cut = severTrailByStomp(trail, leg.basePos, STOMP_RADIUS)
            if (cut.severed) {
              trail = cut.remaining
              threadsSevered++
              playSfx('thread_snap', 0.9)
              setBanner('THREAD SEVERED BY STOMP!', Color4.create(1, 0.42, 0.25, 1), 1.8)
            }

            // Damage player if caught directly under stomp
            if (dist2D(playerPos, leg.basePos) <= STOMP_RADIUS && playerY < 2.2) {
              damagePlayer('CRUSHED BY STRIDER STOMP! (-1 ♥)')
            }

            leg.stompState = 'recover'
            leg.stompTimer = 0.55
          }
        } else if (leg.stompState === 'recover') {
          leg.stompTimer -= safeDt
          if (leg.stompTimer <= 0) {
            leg.stompState = 'idle'
            stompCooldown = boundCount === 0 ? 3.2 : boundCount === 1 ? 2.4 : 1.75
          }
        }
      }

      // Phase 2 & 3: Expanding Jumpable Shockwave Ring from center
      if (boundCount >= 1) {
        if (!boss.shockwaveActive) {
          shockwaveCooldown -= safeDt
          if (shockwaveCooldown <= 0) {
            boss.spawnShockwave()
            playSfx('shockwave', 0.85)
            setBanner('SHOCKWAVE INCOMING — JUMP OVER THE RING!', Color4.create(1, 0.55, 0.2, 1), 1.8)
            shockwaveCooldown = boundCount === 1 ? 6.2 : 4.2
          }
        } else {
          boss.updateShockwave(safeDt, boundCount === 1 ? 9.5 : 12.0)
          const dCenter = dist2D(playerPos, ARENA_CENTER)
          if (
            !boss.shockwaveHitThisWave &&
            Math.abs(dCenter - boss.shockwaveRadius) < 1.15 &&
            playerY < 1.55
          ) {
            boss.shockwaveHitThisWave = true
            damagePlayer('HIT BY SHOCKWAVE — PRESS SPACE TO JUMP! (-1 ♥)')
          }
        }
      }
    }

    // 3. Topple -> Bridge Finale transition
    if (phase === 'toppling') {
      elapsedSec += safeDt
      if (boss.toppleProgress >= 1) {
        phase = 'bridge'
        setBanner('CLIMB THE FALLEN SPINE & SHATTER THE CROWN!', Color4.create(1, 0.9, 0.35, 1), 0)
      }
    }

    // 4. Bridge Finale: Click Crown OR walk directly into it to shatter!
    if (phase === 'bridge') {
      elapsedSec += safeDt
      if (inputSystem.isTriggered(InputAction.IA_PRIMARY, PointerEventType.PET_DOWN, boss.crownCore)) {
        completeVictory()
      } else if (dist2D(playerPos, ARENA_CENTER) < 3.4 && playerY > 3.6) {
        completeVictory()
      }
    }

    boss.updateVisuals(totalTime, playerPos, boundCount, phase, safeDt)
  })
}
