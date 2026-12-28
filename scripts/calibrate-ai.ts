// 컴퓨터 실력 보정용 스크립트
// 실행: node --experimental-strip-types scripts/calibrate-ai.ts
import { DIFFICULTIES } from '../src/data/difficulty.ts'
import { addAimError, newAiMemory, solveShot } from '../src/game/ai.ts'
import { BASE_HP, WIND_MAX } from '../src/game/constants.ts'
import { type FighterState, resolveShot, trace } from '../src/game/physics.ts'
import { mulberry32, randInt } from '../src/game/rng.ts'
import { generateMap, Terrain } from '../src/game/terrain.ts'

const MATCHES = 24
const TURNS = 10
const profiles = DIFFICULTIES.filter((d) => d.id !== 'hell')

// 1) 결정론 확인: 같은 입력이면 같은 결과
{
  const map = generateMap(1234)
  const terrain = new Terrain(map.heights)
  const fighters: FighterState[] = map.spawns.map((x) => ({ x, y: terrain.groundAt(x, 0) ?? 0, hp: BASE_HP, alive: true }))
  const input = { slot: 0 as const, x: fighters[0].x, y: fighters[0].y, facing: 1 as const, angle: 47, power: 63.5, wind: -4, item: null, second: false }
  const a = resolveShot(terrain, fighters, input)
  const b = resolveShot(terrain, fighters, input)
  const same = JSON.stringify(a) === JSON.stringify(b)
  console.log(`결정론: ${same ? '같음' : '다름!'} (착탄 ${a.impact.kind} x=${a.impact.x.toFixed(2)} y=${a.impact.y.toFixed(2)}, 경로 ${a.path.length / 2}점)`)
}

// 2) 난이도별 컴퓨터 평균 피해량
const rand = mulberry32(99)
const stats = new Map(profiles.map((p) => [p.id, { dmg: 0, direct: 0, shots: 0 }]))
const perfect = { dmg: 0, shots: 0 }
let solveMs = 0
let solves = 0

for (let m = 0; m < MATCHES; m++) {
  const map = generateMap(1000 + m * 17)
  const terrain = new Terrain(map.heights)
  const fighters: FighterState[] = map.spawns.map((x) => ({ x, y: terrain.groundAt(x, 0) ?? 0, hp: 9999, alive: true }))
  const memories = new Map(profiles.map((p) => [p.id, newAiMemory()]))
  for (let t = 0; t < TURNS; t++) {
    const wind = randInt(rand, -WIND_MAX, WIND_MAX)
    const t0 = performance.now()
    const best = solveShot(terrain, fighters, 0, 1, wind)
    solveMs += performance.now() - t0
    solves++
    const shoot = (angle: number, power: number, facing: 1 | -1) =>
      resolveShot(terrain, fighters, { slot: 0, x: fighters[0].x, y: fighters[0].y, facing, angle, power, wind, item: null, second: false })
    const exact = shoot(best.angle, best.power, best.facing)
    perfect.dmg += exact.hits.filter((h) => h.slot === 1).reduce((s, h) => s + h.amount, 0)
    perfect.shots++
    for (const p of profiles) {
      const memory = memories.get(p.id)!
      const shot = addAimError(best, p.ai, memory, fighters[1].x, 1, rand)
      const o = shoot(shot.angle, shot.power, shot.facing)
      const st = stats.get(p.id)!
      const hit = o.hits.find((h) => h.slot === 1)
      st.dmg += hit?.amount ?? 0
      st.direct += hit?.direct ? 1 : 0
      st.shots++
    }
  }
}

console.log(`최적 샷 평균 피해: ${(perfect.dmg / perfect.shots).toFixed(1)} / ${perfect.shots}발`)
for (const p of profiles) {
  const st = stats.get(p.id)!
  console.log(`${p.name}: 턴당 평균 피해 ${(st.dmg / st.shots).toFixed(1)}, 직격률 ${((st.direct / st.shots) * 100).toFixed(0)}%`)
}
console.log(`solveShot 평균 ${(solveMs / solves).toFixed(1)}ms`)

// 3) 비행 시간 감 잡기: 평지 45도 파워 100
{
  const flat = new Terrain(new Array(480).fill(200))
  const tr = trace(flat, [], { slot: 0, x: 40, y: 200, facing: 1, angle: 45, power: 100, wind: 0 })
  console.log(`평지 45도 파워100: 사거리 ${(tr.impact.x - 40).toFixed(0)}px, 비행 ${(tr.path.length / 2 / 60).toFixed(2)}초`)
}
