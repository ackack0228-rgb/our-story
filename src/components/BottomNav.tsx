import type { ReactNode } from 'react'
import styles from './BottomNav.module.css'

export type TabKey = 'home' | 'meal' | 'doodle' | 'calendar' | 'more'

const TABS: { key: TabKey; icon: ReactNode; label: string }[] = [
  { key: 'home', label: '홈', icon: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /> },
  { key: 'meal', label: '식사', icon: <path d="M7 2v9m-3-9v5a3 3 0 0 0 6 0V2M7 11v11M17 22V2c-2.5 1.5-4 4-4 8h4" /> },
  { key: 'doodle', label: '낙서', icon: <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /> },
  { key: 'calendar', label: '달력', icon: <><rect x="3" y="4" width="18" height="18" rx="3" /><path d="M16 2v4M8 2v4M3 10h18" /></> },
  {
    key: 'more', label: '더보기',
    icon: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
  },
]

// A floating pill: the open tab shows its name, the others only their icon (the name stays for screen readers).
export function BottomNav({ active, onChange }: { active: TabKey; onChange: (t: TabKey) => void }) {
  return (
    <nav className={styles.bottomnav}>
      {TABS.map((t) => (
        <button
          key={t.key}
          className={`${styles.navbtn} ${active === t.key ? styles.active : ''}`}
          onClick={() => onChange(t.key)}
          aria-current={active === t.key}
        >
          <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">{t.icon}</svg>
          <span className={active === t.key ? undefined : 'srOnly'}>{t.label}</span>
        </button>
      ))}
    </nav>
  )
}
