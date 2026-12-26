import { isDocument, latin, upgrade } from './model.mjs'

const prefix = 'factor-yar:1:'
const currentKey = 'factor-yar:current'
export const id = () => crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-')
export function selectRecord(key) {
  try {
    localStorage.setItem(currentKey, key)
  } catch {
    /* document already saved */
  }
}
export function records() {
  const list = []
  let skipped = 0
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix)) continue
    try {
      const row = JSON.parse(localStorage.getItem(key))
      if (!isDocument(row.doc) || !Number.isFinite(row.updated) || !row.rev) throw Error()
      list.push({ ...row, doc: upgrade(row.doc), id: key.slice(prefix.length) })
    } catch {
      skipped++
    }
  }
  return { list: list.sort((a, b) => b.updated - a.updated), skipped }
}
export const current = () => localStorage.getItem(currentKey)
export function save(key, doc, revision) {
  const raw = localStorage.getItem(prefix + key)
  if (raw ? JSON.parse(raw).rev !== revision : revision !== null) return null
  const rev = id()
  localStorage.setItem(prefix + key, JSON.stringify({ doc, updated: Date.now(), rev }))
  selectRecord(key)
  return rev
}
export function remove(row) {
  const key = prefix + row.id
  if (JSON.parse(localStorage.getItem(key))?.rev !== row.rev) throw Error()
  localStorage.removeItem(key)
}
export function nextNumber(list) {
  const numbers = list
    .map((r) =>
      latin(r.doc.number)
        .trim()
        .replace(/^\d{3}\/پ\//, ''),
    )
    .filter((n) => /^\d{1,12}$/.test(n))
    .map(Number)
  return String(Math.max(1000, ...numbers) + 1)
}
export function restore(raw) {
  const data = JSON.parse(raw)
  if (
    data?.format !== 'factor-yar:1' ||
    !Array.isArray(data.docs) ||
    !data.docs.length ||
    !data.docs.every(isDocument)
  )
    throw Error()
  const inserted = []
  try {
    for (const doc of data.docs) {
      const key = id()
      localStorage.setItem(prefix + key, JSON.stringify({ doc, rev: id(), updated: Date.now() }))
      inserted.push(key)
    }
  } catch (e) {
    for (const key of inserted) localStorage.removeItem(prefix + key)
    throw e
  }
  return inserted.length
}
