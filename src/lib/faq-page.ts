/** The frequent questions of a site, read from the page its owner wrote: `##` is a topic and
 * `###` a question. Works on HTML the renderer already proved safe. Pure. */
export interface Question { id: string; title: string; html: string }
export interface QuestionTopic { id: string; title: string; questions: Question[] }

const HEADING = /<h([23]) id="([^"]*)">([\s\S]*?)<\/h\1>/g
export const plainText = (html: string): string => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
const folded = (value: string) => plainText(value).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()

/** `intro` is what comes before the first heading; a topic without questions is not one. */
export function readQuestions(html: string): { intro: string; topics: QuestionTopic[] } {
  const marks = [...html.matchAll(HEADING)]
  const topics: QuestionTopic[] = []
  marks.forEach((m, i) => {
    const [whole, depth, id, title] = m
    if (depth === '2') return void topics.push({ id, title, questions: [] })
    if (topics.length === 0) topics.push({ id: '', title: '', questions: [] })
    topics[topics.length - 1].questions.push({ id, title, html: html.slice(m.index + whole.length, marks[i + 1]?.index).trim() })
  })
  return { intro: html.slice(0, marks[0]?.index).trim(), topics: topics.filter((t) => t.questions.length > 0) }
}

/** The questions that carry every word of the search, in the question or its answer. */
export function searchQuestions(topics: readonly QuestionTopic[], q: string): QuestionTopic[] {
  const words = folded(q).split(' ').filter(Boolean)
  return topics
    .map((t) => ({ ...t, questions: t.questions.filter((x) => words.every((w) => folded(`${x.title} ${x.html}`).includes(w))) }))
    .filter((t) => t.questions.length > 0)
}
