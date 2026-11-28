import assert from 'node:assert/strict'
import {
  computeLegWrapRadians,
  detectBoundLeg,
  severTrailByStomp,
  windingNumber
} from '../src/logic.ts'

// 1. Winding number encloses center
const square = [
  { x: 0, z: 0 },
  { x: 10, z: 0 },
  { x: 10, z: 10 },
  { x: 0, z: 10 }
]
assert.notEqual(windingNumber(square, { x: 5, z: 5 }), 0, 'Point inside square must have non-zero winding')
assert.equal(windingNumber(square, { x: 15, z: 5 }), 0, 'Point outside square must have zero winding')

// 2. Full circle around Leg 0 binds Leg 0
const legs = [
  { id: 0, x: 22, z: 25, bound: false },
  { id: 1, x: 42, z: 25, bound: false },
  { id: 2, x: 32, z: 43, bound: false }
]
const loopTrail = []
for (let i = 0; i <= 20; i++) {
  const a = (i / 20) * Math.PI * 2
  loopTrail.push({ x: 22 + Math.cos(a) * 4.0, z: 25 + Math.sin(a) * 4.0 })
}
assert.equal(detectBoundLeg(loopTrail, legs), 0, 'Closed loop around Leg 0 must bind Leg 0')

// 3. Already bound leg is ignored
const legsWithBound0 = legs.map((l) => (l.id === 0 ? { ...l, bound: true } : l))
assert.equal(detectBoundLeg(loopTrail, legsWithBound0), -1, 'Already bound leg must not re-bind')

// 4. Partial arc (~180 deg) does not prematurely bind
const halfArc = loopTrail.slice(0, 10)
assert.ok(computeLegWrapRadians(halfArc, legs[0]) > 2.5 && computeLegWrapRadians(halfArc, legs[0]) < 3.6)
assert.equal(detectBoundLeg(halfArc, legs), -1, 'Half arc should not bind yet')

// 5. Stomp severs trail inside blast radius
const cut = severTrailByStomp(loopTrail, { x: 26, z: 25 }, 4.2)
assert.equal(cut.severed, true, 'Stomp intersecting trail must sever it')
assert.ok(cut.remaining.length < loopTrail.length, 'Remaining trail must be truncated after cut')

// 6. Stomp far away does not sever trail
const miss = severTrailByStomp(loopTrail, { x: 55, z: 55 }, 4.2)
assert.equal(miss.severed, false, 'Distant stomp must not sever trail')
assert.equal(miss.remaining.length, loopTrail.length)

console.log('ALL 6 SPINDLE LOGIC TESTS PASSED')
