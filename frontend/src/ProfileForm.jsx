import { useState } from 'react'

const EMPTY = {
  level: 'college', major: 'col_software', year: 1, gpa: '', english_level: 'B1', ielts: '',
  interests: [], target_program: 'cs', bachelor_credits: '',
}

const LEVELS = [['college', 'Колледж IT & Business'], ['bachelor', 'Бакалавриат AIU'], ['graduate', 'Уже есть диплом бакалавра']]

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-sm text-muted">{hint}</span>}
    </label>
  )
}

export default function ProfileForm({ profile, reference, onSave, onDemo }) {
  const [form, setForm] = useState(() => ({
    ...EMPTY, ...profile, ielts: profile?.ielts ?? '', bachelor_credits: profile?.bachelor_credits || '',
  }))
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  // Выпускник выбирает специальность из списка бакалавриата.
  const majorsFor = (level) => reference.majors.filter((m) => m.level === (level === 'college' ? 'college' : 'bachelor'))
  const majors = majorsFor(form.level)

  const setLevel = (e) => {
    const level = e.target.value
    const options = majorsFor(level)
    setForm({ ...form, level, major: options.some((m) => m.id === form.major) ? form.major : options[0].id })
  }
  const toggle = (country) => setForm({
    ...form,
    interests: form.interests.includes(country) ? form.interests.filter((c) => c !== country) : [...form.interests, country],
  })
  const submit = (e) => {
    e.preventDefault()
    onSave({
      ...form, year: Number(form.year), gpa: Number(form.gpa), ielts: form.ielts === '' ? null : Number(form.ielts),
      bachelor_credits: Number(form.bachelor_credits || 0),
    })
  }

  return (
    <form onSubmit={submit} className="max-w-3xl">
      <h1 className="text-3xl font-semibold text-balance">{profile ? 'Профиль' : 'Куда вы можете поехать из AIU'}</h1>
      <p className="mt-2 max-w-xl text-lg text-muted">
        {profile
          ? 'После сохранения список программ пересчитается.'
          : 'Расскажите об учёбе, и мы покажем подходящие программы, сроки подачи и чего пока не хватает.'}
      </p>

      <div className="mt-8 grid gap-x-6 gap-y-6 sm:grid-cols-2">
        <Field label="Где вы учитесь">
          <select className="field" value={form.level} onChange={setLevel}>
            {LEVELS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </Field>
        <Field label="Специальность">
          <select className="field" value={form.major} onChange={set('major')}>
            {majors.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </Field>
        {form.level !== 'graduate' && (
          <Field label="Курс">
            <select className="field" value={form.year} onChange={set('year')}>
              {[1, 2, 3, 4].map((y) => <option key={y}>{y}</option>)}
            </select>
          </Field>
        )}
        <Field label="Средний балл (GPA)" hint="По шкале AIU от 0 до 100">
          <input className="field" type="number" required min="0" max="100" step="0.1" inputMode="decimal" value={form.gpa} onChange={set('gpa')} />
        </Field>
        <Field label="Уровень английского" hint="По внутреннему тесту или вашей оценке">
          <select className="field" value={form.english_level} onChange={set('english_level')}>
            {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((l) => <option key={l}>{l}</option>)}
          </select>
        </Field>
        <Field label="Балл IELTS" hint="Оставьте пустым, если сертификата нет">
          <input className="field" type="number" min="0" max="9" step="0.5" inputMode="decimal" value={form.ielts} onChange={set('ielts')} />
        </Field>
        {form.level === 'college' ? (
          <Field label="Куда хотите поступить на бакалавриат" hint="По этой программе считаем зачёт предметов">
            <select className="field" value={form.target_program} onChange={set('target_program')}>
              {reference.programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
        ) : (
          <Field label="Закрыто кредитов" hint="Вместе с зачтёнными из колледжа, как в транскрипте">
            <input className="field" type="number" required min="0" max="400" inputMode="numeric" value={form.bachelor_credits} onChange={set('bachelor_credits')} />
          </Field>
        )}
      </div>

      <fieldset className="mt-7">
        <legend className="font-semibold">Какие страны интересны</legend>
        <p className="text-sm text-muted">Их программы будут выше в списке</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {reference.countries.map((c) => (
            <label key={c} className="rounded-full border border-muted/60 px-4 py-2 select-none has-checked:border-lake has-checked:bg-lake has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-sign">
              <input type="checkbox" className="sr-only" checked={form.interests.includes(c)} onChange={() => toggle(c)} />
              {c}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-9 flex flex-wrap gap-3">
        <button className="btn btn-main">{profile ? 'Сохранить профиль' : 'Показать программы'}</button>
        {!profile && <button type="button" className="btn btn-quiet" onClick={onDemo}>Заполнить примером</button>}
      </div>
      <p className="mt-4 text-sm text-muted">Данные хранятся в этом браузере. Сервер использует их для расчёта и не сохраняет.</p>
    </form>
  )
}
