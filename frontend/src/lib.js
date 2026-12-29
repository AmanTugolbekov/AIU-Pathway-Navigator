import { useEffect, useState } from 'react'

/** Состояние, которое переживает перезагрузку страницы. Сервер данные студента не хранит. */
export function useStored(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Приватный режим: работаем без сохранения.
    }
  }, [key, value])
  return [value, setValue]
}

export async function api(path, body) {
  const res = await fetch(path, body && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

/** plural(5, ['день', 'дня', 'дней']) → 'дней' */
export function plural(n, [one, few, many]) {
  const d = Math.abs(n) % 10
  const h = Math.abs(n) % 100
  if (h > 10 && h < 20) return many
  return d === 1 ? one : d > 1 && d < 5 ? few : many
}

export const credits = (n) => `${n} ${plural(n, ['кредит', 'кредита', 'кредитов'])}`

export const formatDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })

export const STATUS = {
  fit: { label: 'Подходит', text: 'text-fit', bar: 'bg-fit' },
  near: { label: 'Почти подходит', text: 'text-near', bar: 'bg-[#f0a21c]' },
  ask: { label: 'Условия узнайте в офисе', text: 'text-muted', bar: 'bg-[#8fa3b2]' },
  no: { label: 'Не подходит', text: 'text-no', bar: 'bg-no' },
}

export const DEMO = {
  profile: {
    level: 'college', major: 'col_software', year: 3, gpa: 72, english_level: 'B2', ielts: 5.5,
    interests: ['США', 'Германия', 'Южная Корея'], target_program: 'se', bachelor_credits: 0,
  },
  courses: [
    ['COL-101', 78], ['COL-102', 71], ['COL-103', 66], ['COL-110', 88], ['COL-111', 84], ['COL-120', 75],
    ['COL-121', 95], ['COL-201', 91], ['COL-202', 83], ['COL-203', 80], ['COL-204', 86], ['COL-205', 47], ['COL-206', 69],
  ],
}
