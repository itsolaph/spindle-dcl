import ReactEcs, { Button, Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'

export interface HudState {
  phase: 'idle' | 'fighting' | 'toppling' | 'bridge' | 'victory' | 'defeat'
  legsBound: number
  hp: number
  maxHp: number
  elapsedSec: number
  wrapPercent: number
  bannerText: string
  bannerColor: Color4
  threadsSevered: number
  onRestart: () => void
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m < 10 ? '0' : ''}${m}:${r < 10 ? '0' : ''}${r}`
}

export function renderHud(state: HudState) {
  const hearts = Array.from({ length: state.maxHp }, (_, i) => (i < state.hp ? '♥' : '♡')).join(' ')
  const seals = [0, 1, 2].map((i) => (i < state.legsBound ? '◆' : '◇')).join('   ')

  return (
    <UiEntity
      uiTransform={{
        width: '100%',
        height: '100%',
        flexDirection: 'column',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: { top: 18, bottom: 26, left: 24, right: 24 }
      }}
    >
      {/* TOP BAR: Boss Status + Timer/HP */}
      <UiEntity
        uiTransform={{
          width: '100%',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'flex-start'
        }}
      >
        {/* Left: Controls micro-cue */}
        <UiEntity
          uiTransform={{
            width: 240,
            padding: { top: 8, bottom: 8, left: 12, right: 12 },
            flexDirection: 'column'
          }}
          uiBackground={{ color: Color4.create(0.05, 0.06, 0.09, 0.72) }}
        >
          <Label
            value="SPINDLE"
            color={Color4.create(1, 0.84, 0.34, 1)}
            fontSize={16}
            font="sans-serif"
            textAlign="middle-left"
          />
          <Label
            value="WASD/SHIFT: Spin Thread  |  SPACE: Jump"
            color={Color4.create(0.82, 0.84, 0.9, 1)}
            fontSize={11}
            font="sans-serif"
            textAlign="middle-left"
          />
        </UiEntity>

        {/* Center: Boss Name + 3 Leg Seals + Wrap Progress */}
        <UiEntity
          uiTransform={{
            width: 420,
            padding: { top: 10, bottom: 10, left: 16, right: 16 },
            flexDirection: 'column',
            alignItems: 'center'
          }}
          uiBackground={{ color: Color4.create(0.05, 0.06, 0.09, 0.84) }}
        >
          <Label
            value="THE SPINDLE STRIDER"
            color={Color4.create(1, 0.85, 0.35, 1)}
            fontSize={18}
            font="serif"
            textAlign="middle-center"
          />
          <Label
            value={`LEGS BOUND:  ${seals}  (${state.legsBound}/3)`}
            color={Color4.White()}
            fontSize={14}
            font="sans-serif"
            textAlign="middle-center"
            uiTransform={{ margin: { top: 4, bottom: 6 } }}
          />
          {/* Wrap progress bar */}
          <UiEntity
            uiTransform={{
              width: 340,
              height: 10,
              flexDirection: 'row',
              alignItems: 'center'
            }}
            uiBackground={{ color: Color4.create(0.18, 0.19, 0.24, 0.9) }}
          >
            <UiEntity
              uiTransform={{
                width: `${Math.min(100, Math.max(0, Math.round(state.wrapPercent)))}%`,
                height: '100%'
              }}
              uiBackground={{ color: Color4.create(1, 0.8, 0.22, 1) }}
            />
          </UiEntity>
        </UiEntity>

        {/* Right: HP & 5-Min Timer */}
        <UiEntity
          uiTransform={{
            width: 220,
            padding: { top: 8, bottom: 8, left: 12, right: 12 },
            flexDirection: 'column',
            alignItems: 'flex-end'
          }}
          uiBackground={{ color: Color4.create(0.05, 0.06, 0.09, 0.78) }}
        >
          <Label
            value={hearts}
            color={Color4.create(1, 0.32, 0.25, 1)}
            fontSize={20}
            font="sans-serif"
            textAlign="middle-right"
          />
          <Label
            value={`TIME  ${formatTime(state.elapsedSec)} / 05:00`}
            color={Color4.create(0.88, 0.9, 0.95, 1)}
            fontSize={13}
            font="monospace"
            textAlign="middle-right"
          />
        </UiEntity>
      </UiEntity>

      {/* CENTER MODAL FOR VICTORY / DEFEAT */}
      {(state.phase === 'victory' || state.phase === 'defeat') && (
        <UiEntity
          uiTransform={{
            width: 480,
            padding: { top: 24, bottom: 24, left: 28, right: 28 },
            flexDirection: 'column',
            alignItems: 'center'
          }}
          uiBackground={{ color: Color4.create(0.05, 0.06, 0.1, 0.92) }}
        >
          <Label
            value={state.phase === 'victory' ? 'STRIDER FELLED' : 'GAME OVER'}
            color={
              state.phase === 'victory'
                ? Color4.create(1, 0.84, 0.3, 1)
                : Color4.create(1, 0.28, 0.2, 1)
            }
            fontSize={34}
            font="serif"
            textAlign="middle-center"
          />
          <Label
            value={
              state.phase === 'victory'
                ? `Crown shattered in ${formatTime(state.elapsedSec)}  |  Threads severed: ${state.threadsSevered}`
                : 'The Strider overwhelmed you. Spin your golden thread again.'
            }
            color={Color4.White()}
            fontSize={15}
            font="sans-serif"
            textAlign="middle-center"
            uiTransform={{ margin: { top: 10, bottom: 18 } }}
          />
          <Button
            value="PLAY AGAIN"
            variant="primary"
            fontSize={16}
            uiTransform={{ width: 180, height: 44 }}
            onMouseDown={state.onRestart}
          />
        </UiEntity>
      )}

      {/* BOTTOM BANNER */}
      {state.bannerText !== '' && state.phase !== 'victory' && state.phase !== 'defeat' && (
        <UiEntity
          uiTransform={{
            padding: { top: 10, bottom: 10, left: 24, right: 24 },
            alignItems: 'center',
            justifyContent: 'center'
          }}
          uiBackground={{ color: Color4.create(0.05, 0.06, 0.1, 0.82) }}
        >
          <Label
            value={state.bannerText}
            color={state.bannerColor}
            fontSize={17}
            font="sans-serif"
            textAlign="middle-center"
          />
        </UiEntity>
      )}
    </UiEntity>
  )
}
