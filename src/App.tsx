import { useState } from 'react'
import type { DifficultyId } from './data/difficulty.ts'
import { josa } from './data/josa.ts'
import { getLeader, type LeaderId } from './data/leaders.ts'
import { Match } from './game/match.ts'
import type { Slot } from './game/physics.ts'
import { sfx } from './game/sound.ts'
import { loadRun, newStoryRun, saveRun, type StoryRun, storyMatchConfig } from './modes.ts'
import type { OnlineSession } from './net/session.ts'
import { DifficultyScreen } from './screens/DifficultyScreen.tsx'
import { EndingScreen } from './screens/EndingScreen.tsx'
import { HowToScreen } from './screens/HowToScreen.tsx'
import { MatchScreen, type ResultView } from './screens/MatchScreen.tsx'
import { OnlineMenuScreen } from './screens/OnlineMenuScreen.tsx'
import { OnlineSessionScreen } from './screens/OnlineSessionScreen.tsx'
import { SelectScreen } from './screens/SelectScreen.tsx'
import { StoryScreen } from './screens/StoryScreen.tsx'
import { TitleScreen } from './screens/TitleScreen.tsx'
import { Stage } from './ui/Stage.tsx'

type Screen =
  | { name: 'title' }
  | { name: 'howto' }
  | { name: 'select' }
  | { name: 'difficulty'; leader: LeaderId }
  | { name: 'story'; run: StoryRun }
  | { name: 'story-match'; run: StoryRun; match: Match }
  | { name: 'ending'; run: StoryRun }
  | { name: 'online' }
  | { name: 'online-session'; session: OnlineSession; code: string }

const STAGES = 7

/** 판이 끝난 뒤의 스토리 진행 (이기면 다음 상대, 지면 도전 횟수 +1) */
function advance(run: StoryRun, winner: Slot | -1): StoryRun {
  return winner === 0 ? { ...run, stage: run.stage + 1 } : { ...run, attempts: run.attempts + 1 }
}

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'title' })
  const [saved, setSaved] = useState<StoryRun | null>(() => {
    const run = loadRun()
    return run && run.stage < STAGES ? run : null
  })

  const persist = (run: StoryRun | null) => {
    const keep = run && run.stage < STAGES ? run : null
    saveRun(keep)
    setSaved(keep)
  }

  const toTitle = () => setScreen({ name: 'title' })

  const fight = (run: StoryRun) => {
    sfx.confirm()
    setScreen({ name: 'story-match', run, match: new Match(storyMatchConfig(run)) })
  }

  const storyResult =
    (run: StoryRun, match: Match) =>
    (winner: Slot | -1): ResultView => {
      const opponent = getLeader(run.order[run.stage])
      const next = advance(run, winner)
      if (winner === 0) {
        const last = next.stage >= STAGES
        return {
          title: '승리!',
          note:
            (match.wonByHp ? '함께 바다에 빠졌지만 체력이 더 많이 남았어요. ' : '') +
            (last
              ? `마지막 상대 ${josa(opponent.name, '을/를')} 이겼어요!`
              : `${josa(opponent.name, '을/를')} 이겼어요. 다음 상대가 기다리고 있어요.`),
          actions: [
            {
              label: last ? '엔딩 보기' : '다음 상대 보기',
              tone: 'gold',
              onClick: () => setScreen(last ? { name: 'ending', run: next } : { name: 'story', run: next }),
            },
            { label: '처음으로', onClick: toTitle },
          ],
        }
      }
      let tip = '바람과 지난번 힘을 다시 읽어 보세요.'
      if (match.wonByHp) tip = '함께 바다에 빠지면 체력이 더 많이 남은 쪽이 이겨요.'
      else if (match.fellInSea(0)) tip = '바다에 빠지면 그대로 져요. 빗금 친 땅에서는 섬 안쪽으로 피하세요.'
      return {
        title: winner === -1 ? '무승부' : '패배…',
        note: winner === -1 ? '둘 다 쓰러졌어요. 다시 붙어 보세요.' : `${josa(opponent.name, '이/가')} 이겼어요. ${tip}`,
        actions: [
          { label: '다시 도전', tone: 'gold', onClick: () => fight(next) },
          { label: '스토리 보기', onClick: () => setScreen({ name: 'story', run: next }) },
          { label: '처음으로', onClick: toTitle },
        ],
      }
    }

  let content
  switch (screen.name) {
    case 'title':
      content = (
        <TitleScreen
          canContinue={saved !== null}
          onContinue={() => saved && setScreen({ name: 'story', run: saved })}
          onNewStory={() => setScreen({ name: 'select' })}
          onOnline={() => setScreen({ name: 'online' })}
          onHowTo={() => setScreen({ name: 'howto' })}
        />
      )
      break
    case 'howto':
      content = <HowToScreen onBack={toTitle} />
      break
    case 'select':
      content = (
        <SelectScreen
          initial={saved?.leader}
          onBack={toTitle}
          onPick={(leader) => {
            sfx.confirm()
            setScreen({ name: 'difficulty', leader })
          }}
        />
      )
      break
    case 'difficulty':
      content = (
        <DifficultyScreen
          leader={screen.leader}
          onBack={() => setScreen({ name: 'select' })}
          onStart={(difficulty: DifficultyId) => {
            sfx.confirm()
            const run = newStoryRun(screen.leader, difficulty)
            persist(run)
            setScreen({ name: 'story', run })
          }}
        />
      )
      break
    case 'story':
      content = <StoryScreen run={screen.run} onFight={() => fight(screen.run)} onTitle={toTitle} />
      break
    case 'story-match': {
      const { run } = screen
      const opponent = getLeader(run.order[run.stage])
      content = (
        <MatchScreen
          key={`${run.stage}-${run.attempts}`}
          match={screen.match}
          caption={`스토리 ${run.stage + 1}번째 상대, ${opponent.name}`}
          pausable
          result={storyResult(run, screen.match)}
          onFinish={(winner) => persist(advance(run, winner))}
          quitLabel="처음으로"
          onQuit={toTitle}
        />
      )
      break
    }
    case 'ending':
      content = <EndingScreen run={screen.run} onTitle={toTitle} />
      break
    case 'online':
      content = (
        <OnlineMenuScreen
          onBack={toTitle}
          onConnected={(session, code) => setScreen({ name: 'online-session', session, code })}
        />
      )
      break
    case 'online-session':
      content = <OnlineSessionScreen session={screen.session} code={screen.code} onExit={toTitle} />
      break
  }

  return <Stage>{content}</Stage>
}
