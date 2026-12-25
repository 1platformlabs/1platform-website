import { test, expect } from '@playwright/test'

import { editorialStrings } from '../src/i18n/editorial'

const es = editorialStrings('es')
const en = editorialStrings('en')

test('editorial copy keeps the Spanish fallback and tenant wording', () => {
  expect(editorialStrings('es-MX').addTitle('consultorio')).toBe('Agrega tu consultorio')
  expect(editorialStrings('').viewDirectory).toBe('Ver directorio')
  expect(en.addTitle('practice')).toBe('Add your practice')
  expect(es.amount(2, 'café', 'cafés')).toBe('2 cafés')
  expect(en.amount(1, 'practice', 'practices')).toBe('1 practice')
})

test('counts and search results keep locale-specific plurals and punctuation', () => {
  expect(es.count(0)).toBe('0 artículos')
  expect(en.count(1)).toBe('1 article')
  expect(es.faqFound(1, 'cita')).toBe('1 pregunta para «cita».')
  expect(es.faqFound(2, 'cita')).toBe('2 preguntas para «cita».')
  expect(en.faqFound(1, 'hours')).toBe('1 question for “hours”.')
  expect(en.faqFound(0, 'hours')).toBe('0 questions for “hours”.')
  expect(es.moreCities(1)).toBe('y 1 ciudad más')
  expect(en.moreCities(2)).toBe('and 2 more cities')
})

test('opening hours use localized weekday casing and connectors', () => {
  expect(es.dayRange(es.days.tue, es.days.wed, true)).toBe('Martes y miércoles')
  expect(en.dayRange(en.days.tue, en.days.wed, true)).toBe('Tuesday and Wednesday')
  expect(es.dayRange(es.days.mon, es.days.fri, false)).toBe('Lunes a viernes')
  expect(en.dayRange(en.days.mon, en.days.fri, false)).toBe('Monday to Friday')
})
