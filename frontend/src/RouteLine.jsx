import { credits } from './lib'

const STOPS = [
  { at: 0, label: 'Старт' },
  { at: 60, label: '2 курс' },
  { at: 120, label: 'Уход на 2+2' },
  { at: 180, label: '4 курс' },
  { at: 240, label: 'Диплом' },
]

export default function RouteLine({ earned, program, tooLate }) {
  const done = Math.min(earned, 240)
  const toBranch = 120 - earned
  const branchOpen = toBranch <= 0 && !tooLate
  return (
    <section aria-label="Ваш маршрут по кредитам" className="mx-auto max-w-5xl px-4 pt-6 pb-8 sm:px-6">
      <p className="max-w-3xl text-2xl leading-tight font-semibold text-balance sm:text-3xl">
        {tooLate
          ? `Закрыто ${credits(earned)} из 240. На 2+2 уезжают после второго курса.`
          : toBranch > 0
          ? `Закрыто ${credits(earned)}. До отъезда по 2+2 осталось ${toBranch}.`
          : `Закрыто ${credits(earned)}. Для программ 2+2 этого достаточно.`}
      </p>
      <p className="mt-1.5 text-white/80">Бакалавриат: {program}, всего 240 кредитов</p>

      <div className="relative mx-3 mt-7 h-32" aria-hidden="true">
        <svg className="absolute inset-0 size-full overflow-visible" viewBox="0 0 240 128" preserveAspectRatio="none">
          <path d="M120 38 L138 96 H240" fill="none" stroke={branchOpen ? '#ffc83d' : '#7fb2d6'} strokeWidth="8"
            strokeLinejoin="round" strokeDasharray={branchOpen ? undefined : '3 7'} vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="absolute inset-x-0 top-[34px] h-2 rounded-full bg-[#7fb2d6]" />
        <div className="route-fill absolute top-[34px] left-0 h-2 rounded-full bg-sign" style={{ width: `${(done / 240) * 100}%` }} />
        {STOPS.map((s) => (
          <div key={s.at} className="absolute top-0" style={{ left: `${(s.at / 240) * 100}%` }}>
            <span className={`absolute top-0 text-sm whitespace-nowrap ${s.at === 0 ? '-left-3' : s.at === 240 ? '-right-3' : '-translate-x-1/2'} ${s.at === 180 ? 'max-sm:hidden' : ''}`}>
              {s.label}
            </span>
            <span className={`absolute top-[28px] size-5 -translate-x-1/2 rounded-full border-4 bg-lake ${done >= s.at ? 'border-sign' : 'border-[#7fb2d6]'}`} />
            <span className={`absolute top-[54px] text-sm text-white/80 tabular-nums ${s.at === 120 ? '-translate-x-[130%]' : '-translate-x-1/2'}`}>{s.at}</span>
          </div>
        ))}
        <span className="absolute top-[104px] right-0 text-sm whitespace-nowrap">Хьюстон, Инчхон, Хоф</span>
      </div>
    </section>
  )
}
