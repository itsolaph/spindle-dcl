import { AudioSource, Entity, Transform, engine } from '@dcl/sdk/ecs'
import { Vector3 } from '@dcl/sdk/math'

export type SfxName =
  | 'stomp_warn'
  | 'stomp_impact'
  | 'thread_snap'
  | 'leg_bind'
  | 'shockwave'
  | 'player_hit'
  | 'topple'
  | 'victory'

const SFX_FILES: Record<SfxName, string> = {
  stomp_warn: 'sounds/stomp_warn.wav',
  stomp_impact: 'sounds/stomp_impact.wav',
  thread_snap: 'sounds/thread_snap.wav',
  leg_bind: 'sounds/leg_bind.wav',
  shockwave: 'sounds/shockwave.wav',
  player_hit: 'sounds/player_hit.wav',
  topple: 'sounds/topple.wav',
  victory: 'sounds/victory.wav'
}

const audioEntities: Partial<Record<SfxName, Entity>> = {}

export function initAudio(): void {
  ;(Object.keys(SFX_FILES) as SfxName[]).forEach((key) => {
    const e = engine.addEntity()
    Transform.create(e, { position: Vector3.create(32, 4, 32) })
    AudioSource.create(e, {
      audioClipUrl: SFX_FILES[key],
      loop: false,
      playing: false,
      volume: 0.9,
      global: true
    })
    audioEntities[key] = e
  })
}

export function playSfx(name: SfxName, volume = 0.9): void {
  const e = audioEntities[name]
  if (!e) return
  AudioSource.createOrReplace(e, {
    audioClipUrl: SFX_FILES[name],
    loop: false,
    playing: true,
    volume,
    global: true
  })
}
