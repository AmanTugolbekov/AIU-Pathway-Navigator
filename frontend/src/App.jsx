import { useEffect, useState } from 'react'
import Credits from './Credits'
import ProfileForm from './ProfileForm'
import Programs from './Programs'
import RouteLine from './RouteLine'
import { DEMO, api, useStored } from './lib'

const TABS = [['programs', 'Программы'], ['credits', 'Мои кредиты'], ['profile', 'Профиль']]

export default function App() {
  const [profile, setProfile] = useStored('aiu.profile', null)
  const [courses, setCourses] = useStored('aiu.courses', [])
  const [checklist, setChecklist] = useStored('aiu.checklist', {})
  const [reference, setReference] = useState(null)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [tab, setTab] = useState('programs')

  useEffect(() => {
    api('/api/reference').then(setReference).catch(() => setError(true))
  }, [attempt])

  useEffect(() => {
    if (!profile) return
    let stale = false
    api('/api/pathway', { profile, courses })
      .then((r) => { if (!stale) { setResult(r); setError(false) } })
      .catch(() => { if (!stale) setError(true) })
    return () => { stale = true }
  }, [profile, courses, attempt])

  const go = (next) => { setTab(next); window.scrollTo(0, 0) }
  const loadDemo = () => {
    setCourses(DEMO.courses.map(([code, grade]) => {
      const { name, credits } = reference.courses.find((c) => c.code === code)
      return { code, name, credits, grade }
    }))
    setProfile(DEMO.profile)
    go('programs')
  }
  const reset = () => {
    if (!window.confirm('Удалить профиль, предметы и отметки о документах из этого браузера?')) return
    setProfile(null); setCourses([]); setChecklist({}); setResult(null); go('programs')
  }

  const view = profile ? tab : 'profile'
  const programName = reference?.programs.find((p) => p.id === profile?.target_program)?.name
  const majorName = reference?.majors.find((m) => m.id === profile?.major)?.name

  return (
    <>
      <header className="bg-lake text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 pt-5 sm:px-6">
          <p className="text-lg font-semibold">AIU Pathway Navigator</p>
          {profile && (
            <nav className="-mx-3 flex flex-wrap" aria-label="Разделы">
              {TABS.map(([id, label]) => (
                <button key={id} type="button" aria-current={view === id ? 'page' : undefined} onClick={() => go(id)}
                  className="border-b-4 border-transparent px-3 py-2 hover:border-white/40 aria-[current=page]:border-sign aria-[current=page]:font-semibold">
                  {label}
                </button>
              ))}
            </nav>
          )}
        </div>
        {profile && result && view !== 'profile' && profile.level !== 'graduate'
          ? <RouteLine tooLate={profile.level === 'bachelor' && profile.year > 2} earned={result.earned} program={profile.level === 'college' ? programName : majorName} />
          : <div className="h-5" />}
      </header>

      <main className="mx-auto max-w-5xl px-4 py-9 sm:px-6">
        {error && (
          <div role="alert" className="mb-8 rounded-lg border border-no p-5">
            <p className="font-semibold">Не удалось получить данные с сервера.</p>
            <p>Проверьте соединение и повторите запрос.</p>
            <button type="button" className="btn btn-quiet mt-3" onClick={() => { setError(false); setAttempt(attempt + 1) }}>Повторить</button>
          </div>
        )}
        {!reference || (view !== 'profile' && !result) ? (
          !error && <p className="text-muted">Загружаем программы</p>
        ) : view === 'profile' ? (
          <>
            <ProfileForm profile={profile} reference={reference} onDemo={loadDemo} onSave={(p) => { setProfile(p); go('programs') }} />
            {profile && <button type="button" className="mt-8 text-no underline underline-offset-4" onClick={reset}>Удалить мои данные</button>}
          </>
        ) : view === 'credits' ? (
          <Credits results={result.credits} target={profile.target_program} isCollege={profile.level === 'college'} catalog={reference.courses}
            courses={courses} setCourses={setCourses} onTarget={(id) => setProfile({ ...profile, target_program: id })} />
        ) : (
          <Programs matches={result.matches} interests={profile.interests} checklist={checklist} setChecklist={setChecklist} />
        )}
      </main>
    </>
  )
}
