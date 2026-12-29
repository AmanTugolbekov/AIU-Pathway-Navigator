import { useState } from 'react'
import { credits, plural } from './lib'

const BLANK = { code: '', name: '', credits: '', grade: '' }

function AddCourse({ catalog, courses, onAdd }) {
  const [form, setForm] = useState(BLANK)
  const free = catalog.filter((c) => !courses.some((x) => x.code === c.code))
  const custom = form.code === 'custom'
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const pick = (e) => {
    const c = catalog.find((x) => x.code === e.target.value)
    setForm({ ...BLANK, grade: form.grade, code: e.target.value, name: c?.name ?? '', credits: c?.credits ?? '' })
  }
  const submit = (e) => {
    e.preventDefault()
    onAdd({
      code: custom ? `X-${Date.now()}` : form.code, name: form.name.trim(),
      credits: Number(form.credits), grade: Number(form.grade),
    })
    setForm(BLANK)
  }
  return (
    <form onSubmit={submit} className="mt-6 grid items-end gap-3 rounded-lg bg-mist p-4 sm:grid-cols-[1fr_6.5rem_6.5rem_auto]">
      <div className="grid gap-3">
        <label>
          <span className="mb-1 block text-sm font-semibold">Предмет</span>
          <select className="field" required value={form.code} onChange={pick}>
            <option value="">Выберите предмет</option>
            {free.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            <option value="custom">Другой предмет</option>
          </select>
        </label>
        {custom && (
          <label>
            <span className="mb-1 block text-sm font-semibold">Название предмета</span>
            <input className="field" required maxLength="120" pattern=".*\S.*" value={form.name} onChange={set('name')} />
          </label>
        )}
      </div>
      <label>
        <span className="mb-1 block text-sm font-semibold">Кредиты</span>
        <input className="field" type="number" required min="1" max="30" value={form.credits} onChange={set('credits')} />
      </label>
      <label>
        <span className="mb-1 block text-sm font-semibold">Оценка</span>
        <input className="field" type="number" required min="0" max="100" step="0.1" value={form.grade} onChange={set('grade')} />
      </label>
      <button className="btn btn-main">Добавить</button>
    </form>
  )
}

export default function Credits({ results, target, isCollege, catalog, courses, setCourses, onTarget }) {
  const current = results.find((r) => r.program === target)
  const best = Math.max(...results.map((r) => r.recognized))
  const passed = current.items.filter((i) => i.recognized > 0).length

  return (
    <div>
      <h1 className="text-3xl font-semibold">Мои кредиты</h1>
      <p className="mt-2 max-w-2xl text-lg text-muted">
        {courses.length === 0
          ? 'Добавьте предметы колледжа, и вы увидите, что зачтётся на бакалавриате.'
          : `На ${current.name} ${plural(passed, ['засчитывается', 'засчитываются', 'засчитываются'])} ${passed} из ${courses.length} ${plural(courses.length, ['предмета', 'предметов', 'предметов'])}: ${credits(current.recognized)}.`}
      </p>
      <p className="mt-4 max-w-2xl border-l-4 border-sign pl-3">
        Таблица соответствия демонстрационная и не утверждена деканатом. Решение о зачёте принимает деканат.
      </p>
      {!isCollege && (
        <p className="mt-3 max-w-2xl text-muted">
          Вы уже не в колледже, поэтому для подбора программ берётся число кредитов из профиля.
        </p>
      )}

      {courses.length > 0 && (
        <section className="mt-9">
          <h2 className="text-xl font-semibold">Если выбрать другую программу</h2>
          <div className="mt-3 grid gap-1" role="group" aria-label="Программа бакалавриата">
            {results.map((r) => (
              <button key={r.program} type="button" aria-pressed={r.program === target} onClick={() => onTarget(r.program)}
                className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 rounded-md px-3 py-2.5 text-left hover:bg-mist aria-pressed:bg-mist sm:grid-cols-[17rem_1fr_11rem]">
                <span className={r.program === target ? 'font-semibold' : ''}>{r.name}</span>
                <span className="h-3 rounded-full bg-rule max-sm:order-last max-sm:col-span-2">
                  <span className="route-fill block h-full rounded-full bg-lake" style={{ width: `${best ? (r.recognized / best) * 100 : 0}%` }} />
                </span>
                <span className="text-right tabular-nums">
                  {r.recognized} зачтено{r.lost > 0 && <span className="text-muted">, {r.lost} нет</span>}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="mt-9">
        <h2 className="text-xl font-semibold">Предметы колледжа</h2>
        <AddCourse catalog={catalog} courses={courses} onAdd={(c) => setCourses([...courses, c])} />
        {courses.length > 0 && (
          <ul className="mt-4 divide-y divide-rule">
            {current.items.map((item) => (
              <li key={item.code} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[1fr_1fr_auto]">
                <div>
                  <p className="font-semibold">{item.name}</p>
                  <p className="text-sm text-muted">{credits(item.credits)}, оценка {String(item.grade).replace('.', ',')}</p>
                </div>
                <div className="max-sm:order-last max-sm:col-span-2">
                  {item.recognized > 0 ? (
                    <><p className="font-semibold text-fit">Зачтено {credits(item.recognized)}</p><p className="text-sm text-muted">{item.equivalent}</p></>
                  ) : (
                    <><p className="font-semibold text-no">Не зачтено</p><p className="text-sm text-muted">{item.reason}</p></>
                  )}
                </div>
                <button type="button" aria-label={`Удалить предмет «${item.name}»`} onClick={() => setCourses(courses.filter((c) => c.code !== item.code))}
                  className="rounded-md px-3 py-2 text-muted hover:bg-mist hover:text-ink">Удалить</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
