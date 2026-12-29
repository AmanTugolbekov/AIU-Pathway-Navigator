import { useState } from 'react'
import { STATUS, formatDate, plural } from './lib'

const MARK = { ok: ['✓', 'text-fit', 'Выполнено'], near: ['!', 'text-near', 'Не хватает'], no: ['✕', 'text-no', 'Не выполнено'], unknown: ['?', 'text-muted', 'Неизвестно'] }

function Deadline({ m }) {
  if (!m.deadline) return <p className="text-muted">Срок не опубликован</p>
  if (m.closed) return <p className="text-muted">Приём закрыт</p>
  const left = m.days_left === 0 ? 'Последний день' : `${plural(m.days_left, ['Остался', 'Осталось', 'Осталось'])} ${m.days_left} ${plural(m.days_left, ['день', 'дня', 'дней'])}`
  return (
    <div>
      <p className={m.days_left <= 14 ? 'inline-block rounded bg-sign px-2 py-0.5 font-semibold' : 'font-semibold'}>{left}</p>
      <p className="mt-1 text-sm text-muted">до {formatDate(m.deadline)}</p>
    </div>
  )
}

function Card({ m, done, onToggleDoc }) {
  const s = STATUS[m.status]
  const ready = m.documents.filter((d) => done.includes(d)).length
  // Самое важное на свёрнутой карточке: что мешает подать прямо сейчас.
  const gaps = m.checks.filter((c) => c.state === (m.status === 'no' ? 'no' : 'near'))
  const hasAssumed = m.checks.some((c) => c.assumed)
  return (
    <li>
      <details className="group overflow-hidden rounded-lg border border-rule open:border-lake">
        <summary className="relative grid list-none gap-x-6 gap-y-3 py-4 pr-5 pl-7 hover:bg-mist/60 sm:grid-cols-[1fr_12rem] [&::-webkit-details-marker]:hidden">
          <span className={`absolute inset-y-0 left-0 w-2 ${m.closed ? 'bg-rule' : s.bar}`} />
          <div>
            <p className={`font-semibold ${s.text}`}>{s.label}</p>
            <h3 className="mt-0.5 text-xl leading-snug font-semibold">{m.title}</h3>
            <p className="mt-0.5 text-muted">{m.city ? `${m.city}, ${m.country}` : m.country}. {m.format}</p>
            {gaps.length > 0 && (
              <ul className="mt-2">{gaps.map((c) => <li key={c.key}>{c.text}{c.assumed && <span className="text-muted"> (ориентир)</span>}</li>)}</ul>
            )}
          </div>
          <div className="sm:text-right">
            <Deadline m={m} />
            <p className="mt-2 text-lake underline underline-offset-4 group-open:hidden">Подробнее</p>
            <p className="mt-2 hidden text-lake underline underline-offset-4 group-open:block">Свернуть</p>
          </div>
        </summary>

        <div className="border-t border-rule py-5 pr-5 pl-7">
          <p className="max-w-2xl">{m.summary}</p>
          <p className="mt-1 text-muted">{m.university}</p>
          {m.note && <p className="mt-2 max-w-2xl">{m.note}</p>}

          <div className="mt-6 grid gap-8 sm:grid-cols-2">
            <section>
              <h4 className="font-semibold">Условия</h4>
              <ul className="mt-2 space-y-2">
                {m.checks.map((c) => {
                  const [icon, color, name] = MARK[c.state]
                  return (
                    <li key={c.key} className="flex gap-3">
                      <span className={`w-4 shrink-0 text-center font-bold ${color}`} role="img" aria-label={name}>{icon}</span>
                      <span>{c.text}{c.assumed && <span className="text-muted"> (ориентир)</span>}</span>
                    </li>
                  )
                })}
              </ul>
              {hasAssumed && (
                <p className="mt-3 text-sm text-muted">Ориентир задали авторы сервиса, официальный порог не опубликован. Уточните его в международном офисе.</p>
              )}
            </section>
            <section>
              <h4 className="font-semibold">Документы: готово {ready} из {m.documents.length}</h4>
              <ul className="mt-2 space-y-2">
                {m.documents.map((d) => (
                  <li key={d}>
                    <label className="flex gap-3">
                      <input type="checkbox" className="mt-1 size-4 shrink-0 accent-lake" checked={done.includes(d)} onChange={() => onToggleDoc(d)} />
                      <span className={done.includes(d) ? 'text-muted line-through' : ''}>{d}</span>
                    </label>
                  </li>
                ))}
              </ul>
              {m.assumed.includes('documents') && <p className="mt-3 text-sm text-muted">Список примерный, точный запросите в офисе.</p>}
            </section>
          </div>

          {m.deadline_note && <p className="mt-6 max-w-2xl">{m.deadline_note}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            {m.deadline && !m.closed && (
              <a className="btn btn-main" href={`/api/agreements/${m.id}/deadline.ics`} download>Добавить дедлайн в календарь</a>
            )}
            <a className="text-lake underline underline-offset-4" href={m.source_url} target="_blank" rel="noreferrer">Открыть источник</a>
            <a className="text-lake underline underline-offset-4" href="mailto:intoffice@alatoo.edu.kg">Написать в международный офис</a>
          </div>
          {m.deadline && !m.closed && <p className="mt-2 text-sm text-muted">Календарь напомнит за 14 дней и за 3 дня.</p>}
        </div>
      </details>
    </li>
  )
}

export default function Programs({ matches, interests, checklist, setChecklist }) {
  const [status, setStatus] = useState('all')
  const [format, setFormat] = useState('')
  const [onlyMine, setOnlyMine] = useState(false)

  const formats = [...new Set(matches.map((m) => m.format))].sort()
  const mine = onlyMine && interests.length > 0
  const pool = matches.filter((m) => (!format || m.format === format) && (!mine || interests.includes(m.country)))
  const shown = pool.filter((m) => status === 'all' || m.status === status)
  const open = shown.filter((m) => !m.closed)
  const closed = shown.filter((m) => m.closed)

  const toggleDoc = (id) => (doc) => {
    const done = checklist[id] ?? []
    setChecklist({ ...checklist, [id]: done.includes(doc) ? done.filter((d) => d !== doc) : [...done, doc] })
  }
  const list = (items) => (
    <ul className="mt-4 space-y-3">
      {items.map((m) => <Card key={m.id} m={m} done={checklist[m.id] ?? []} onToggleDoc={toggleDoc(m.id)} />)}
    </ul>
  )

  return (
    <div>
      <h1 className="text-3xl font-semibold">Программы за рубежом</h1>
      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Соответствие профилю">
        {[['all', 'Все'], ...Object.entries(STATUS).map(([id, s]) => [id, s.label])].map(([id, label]) => (
          <button key={id} type="button" aria-pressed={status === id} onClick={() => setStatus(id)}
            className="rounded-full border border-muted/60 px-4 py-2 hover:bg-mist aria-pressed:border-lake aria-pressed:bg-lake aria-pressed:text-white">
            {label} <span className="tabular-nums opacity-80">{id === 'all' ? pool.length : pool.filter((m) => m.status === id).length}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <label className="flex items-center gap-2">
          Формат
          <select className="field w-auto py-2" value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="">Любой</option>
            {formats.map((f) => <option key={f}>{f}</option>)}
          </select>
        </label>
        {interests.length > 0 && (
          <label className="flex items-center gap-2">
            <input type="checkbox" className="size-4 accent-lake" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />
            Только страны из профиля
          </label>
        )}
      </div>

      {shown.length === 0 && (
        <div className="mt-8 rounded-lg bg-mist p-6">
          <p className="font-semibold">С такими фильтрами программ нет.</p>
          <button type="button" className="btn btn-quiet mt-3" onClick={() => { setStatus('all'); setFormat(''); setOnlyMine(false) }}>Сбросить фильтры</button>
        </div>
      )}
      {open.length > 0 && list(open)}
      {closed.length > 0 && <><h2 className="mt-10 text-xl font-semibold">Приём закрыт</h2>{list(closed)}</>}
    </div>
  )
}
