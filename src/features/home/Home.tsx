import { useState } from 'react'
import { useSession } from '../../hooks/useSession'
import { useAnswers } from '../../hooks/useAnswers'
import { computeDday, milestoneProgress, nextMilestone, todayLocalISODate } from '../../lib/date'
import { cardStatus, questionFor } from '../../lib/answers'
import { recapToAnnounce, type YearMonth } from '../../lib/recap'
import { PokeButton } from './PokeButton'
import { OnThisDay } from './OnThisDay'
import { RecapNotice } from './RecapNotice'
import { BalanceGame } from './BalanceGame'
import { QuestionChat } from './QuestionChat'
import styles from './Home.module.css'

export function Home({ onOpenRecap }: { onOpenRecap?: (month: YearMonth) => void }) {
  const { me, settings: room } = useSession()
  const answers = useAnswers()
  const [chatOpen, setChatOpen] = useState(false)

  const diff = room.startDate ? computeDday(room.startDate) : null
  const milestone = diff !== null ? nextMilestone(diff) : null
  const today = todayLocalISODate()
  const partnerName = me === 'A' ? room.nameB : room.nameA
  const lastMonth = recapToAnnounce(today)

  return (
    <div className={styles.tiles}>
      <div className={styles.hero}>
        <div className={styles.label}>TOGETHER SINCE{room.startDate ? ` ${room.startDate.replace(/-/g, '.')}` : ''}</div>
        <div className={styles.ddayNum}>{diff !== null ? `D+${diff}` : 'D+?'}</div>
        {diff !== null && milestone !== null ? (
          <>
            <div className={styles.milestone}>
              {diff === milestone
                ? <span>🎉 오늘이 D+{milestone}!</span>
                : <><span>다음 기념일 D+{milestone}</span><b>{milestone - diff}일 남음</b></>}
            </div>
            <div className={styles.bar}><i style={{ width: `${milestoneProgress(diff) * 100}%` }} /></div>
          </>
        ) : (
          <div className={styles.milestone}>⚙ 눌러서 만난 날짜를 설정해주세요</div>
        )}
      </div>

      <PokeButton />

      {lastMonth && onOpenRecap && <RecapNotice month={lastMonth} onOpen={() => onOpenRecap(lastMonth)} />}

      <OnThisDay />

      <button type="button" className={styles.questionCard} onClick={() => setChatOpen(true)}>
        <span className={styles.tag}>💭 오늘의 질문</span>
        <span className={styles.qText}>&quot;{questionFor(answers.items, today)}&quot;</span>
        <span className={styles.qFoot}>
          <span className={styles.qStatus}>{cardStatus(answers.items, today, me, partnerName)}</span>
          <span className={styles.go} aria-hidden="true">→</span>
        </span>
      </button>

      <section className={styles.balance}>
        <div className={styles.tag}>⚖️ 오늘의 밸런스 게임</div>
        <BalanceGame />
      </section>

      {chatOpen && (
        <QuestionChat answers={answers.items} error={answers.error} onSend={answers.send} onClose={() => setChatOpen(false)} />
      )}
    </div>
  )
}
