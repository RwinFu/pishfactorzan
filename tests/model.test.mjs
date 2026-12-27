import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calculate,
  validate,
  converted,
  example,
  blank,
  item,
  parse,
  isDocument,
  validDate,
  today,
} from '../web/model.mjs'
import * as db from '../web/store.mjs'

test('mixed numerals and strict decimal/group separators', () => {
  assert.equal(parse('۱٬۲٣۴'), 1234n)
  assert.equal(parse('۲٫۳۵', 3), 2350n)
  for (const s of ['-1', '1,00', '12x', '1.2', 'Infinity', '1e2', '']) assert.equal(parse(s), null)
})
test('Persian leap day, Tehran midnight, and invalid dates', () => {
  assert.equal(today(new Date('2025-03-20T20:31:00Z')), '1404/01/01')
  assert.ok(validDate('۱۴۰۳/۱۲/۳۰'))
  for (const s of ['1404/12/30', '1402/7/31', '1404/00/01', '2025/2/20', '1404/1/1!'])
    assert.ok(!validDate(s))
})
test('sample ready to print, blank draft is not', () => {
  assert.deepEqual(validate(example()), {})
  assert.equal(calculate(example()).total, 14107500n)
  assert.ok(validate(blank('1')).buyer)
  assert.ok(validate(blank('1'))['0.price'])
})
test('order of discounts, tax and shipping', () => {
  const d = example()
  d.items = [{ ...item('کالا', '۲٫۵', '۴۰۰۰'), off: '۱۰' }]
  d.shipping = '100'
  const s = calculate(d)
  assert.deepEqual([s.gross, s.lineOff, s.discount, s.tax, s.total], [10000n, 1000n, 450n, 855n, 9505n])
  d.mode = 'fixed'
  d.discount = '1000'
  assert.equal(calculate(d).total, 8900n)
})
test('large integer amounts and half-up fractional quantities', () => {
  const d = blank('2')
  d.items = [item('A', '2', '999999999999999999'), item('B', '0.005', '100')]
  assert.equal(calculate(d).total, 1999999999999999999n)
})
test('invalid input never gives a payable total', () => {
  const d = example()
  for (const patch of [
    { tax: '100.01' },
    { mode: 'fixed', discount: '99999999999' },
    { shipping: '-1' },
    { items: [item('x', '0', '1')] },
    { items: [item('x', '0.0001', '1')] },
  ]) {
    assert.equal(calculate({ ...d, ...patch }).total, null)
  }
})
test('exact currency conversion preserves percentages', () => {
  const d = example()
  const rial = converted(d)
  assert.equal(rial.discount, d.discount)
  assert.equal(calculate(rial).total, 10n * calculate(d).total)
  assert.deepEqual(converted(rial), d)
  rial.shipping = '15'
  assert.equal(converted(rial), null)
})
test('reject invalid backup data', () => {
  const d = example()
  assert.ok(isDocument(d))
  for (const patch of [
    { items: [] },
    { logo: 'https://example.org/a.png' },
    { color: 'bad' },
    { buyer: null },
    { items: [{}] },
  ])
    assert.ok(!isDocument({ ...d, ...patch }))
})
test('no stale overwrites, safe restore, rollback on quota errors', () => {
  globalThis.localStorage = {
    getItem(k) {
      return this[k] ?? null
    },
    setItem(k, v) {
      this[k] = v
    },
    removeItem(k) {
      delete this[k]
    },
  }
  const doc = example()
  const rev = db.save('a', doc, null)
  assert.ok(rev)
  assert.equal(db.save('a', doc, 'old'), null)
  assert.equal(db.nextNumber(db.records().list), '1002')
  const backup = (docs) => JSON.stringify({ format: 'factor-yar:1', docs })
  assert.throws(() => db.restore(backup([doc, {}])))
  assert.equal(db.records().list.length, 1)
  assert.equal(db.restore(backup([doc])), 1)
  let writes = 0
  localStorage.setItem = function (k, v) {
    if (++writes > 1) throw Error('quota')
    this[k] = v
  }
  assert.throws(() => db.restore(backup([doc, doc])))
  assert.equal(db.records().list.length, 2)
  db.remove({ id: 'a', rev })
  assert.equal(db.save('a', doc, rev), null)
})

test('existing archives and built-in logos remain compatible', () => {
  const old = example()
  delete old.brand
  assert.ok(isDocument(old))
  for (const name of ['prm', 'bearing']) {
    const logo = name === 'prm' ? 'assets/prm.png' : 'assets/bearing.svg'
    assert.ok(isDocument({ ...old, brand: name, logo }))
    assert.equal(isDocument({ ...old, brand: name, stamp: logo }), false)
  }
  assert.equal(isDocument({ ...old, brand: 'other' }), false)
})

test('switching seller profiles isolates payment and stamp while preserving the order', async () => {
  const { applyBrand, saveBrand } = await import('../web/brands.mjs')
  globalThis.localStorage = {
    getItem(k) {
      return this[k] ?? null
    },
    setItem(k, v) {
      this[k] = v
    },
  }
  const doc = example()
  const original = structuredClone(doc)
  applyBrand(doc, 'prm')
  doc.bank = 'اطلاعات آزمایشی'
  doc.stamp = 'data:image/png;base64,QQ=='
  saveBrand(doc)
  applyBrand(doc, 'bearing')
  assert.equal(doc.bank, '')
  assert.equal(doc.stamp, '')
  assert.equal(doc.seller.name, 'برینگ آنلاین')
  applyBrand(doc, 'prm')
  assert.equal(doc.bank, 'اطلاعات آزمایشی')
  assert.equal(doc.stamp, 'data:image/png;base64,QQ==')
  for (const property of ['buyer', 'items', 'number', 'date', 'tax', 'discount', 'currency'])
    assert.deepEqual(doc[property], original[property])
})

test('euro math uses cents, including tax, fees and fixed discount', async () => {
  const { money } = await import('../web/model.mjs')
  const d = {
    ...blank('1001'),
    currency: 'یورو',
    items: [item('A', '2', '۱٬۲۵۰٫۲۵')],
    mode: 'fixed',
    discount: '0.50',
    tax: '10',
    shipping: '5.03',
  }
  const sums = calculate(d)
  assert.equal(sums.lines[0], 250050n)
  assert.equal(sums.total, 275503n)
  assert.equal(money(sums.total, d.currency), '2,755.03')
  assert.equal(converted(d), null)
  assert.equal(calculate({ ...d, shipping: '1.234' }).total, null)
  assert.equal(calculate({ ...d, currency: 'ریال' }).total, null)
})

test('old documents keep their layout, amounts and item text', async () => {
  const { upgrade } = await import('../web/model.mjs')
  const { layout, letter, showTotal, ...legacy } = example()
  legacy.items = legacy.items.map(({ maker, lead, ...r }) => r)
  assert.ok(isDocument(legacy))
  const restored = upgrade(legacy)
  assert.equal(restored.layout, 'invoice')
  assert.equal(restored.items[0].maker, '')
  assert.equal(restored.items[0].name, legacy.items[0].name)
  assert.equal(calculate(restored).total, 14107500n)
  assert.equal(db.nextNumber([{ doc: { number: '۴۰۵/پ/۱۲۳۴' } }]), '1235')
})

test('custom fields retain their data across moves, conversion and deletion', async () => {
  const { setColumn, removeColumn, orderedColumns } = await import('../web/columns.mjs')
  const d = example()
  const total = calculate(d).total
  setColumn(d, 0, { label: 'کد فنی', slot: 2, weight: 14 })
  setColumn(d, 1, { label: 'مبدأ', slot: 5, weight: 9 })
  d.items[0].extra = ['A-321', 'DE']
  setColumn(d, 0, { label: 'کد', slot: 6, weight: 21 })
  assert.deepEqual(
    orderedColumns(d)
      .map((c) => c.custom)
      .filter((n) => n !== undefined),
    [1, 0],
  )
  assert.deepEqual(d.items[0].extra, ['A-321', 'DE'])
  assert.equal(calculate(d).total, total)
  assert.ok(isDocument(d))
  assert.deepEqual(converted(d).items[0].extra, d.items[0].extra)
  removeColumn(d, 0)
  assert.deepEqual(d.items[0].extra, ['DE'])
  assert.ok(isDocument(d))
  d.items[0].extra.push('orphan')
  assert.equal(isDocument(d), false)
})
test('restoring legacy stamp and validating independent marks and custom fields', async () => {
  const { upgrade } = await import('../web/model.mjs')
  const { columns, signature, marks, ...legacy } = example()
  legacy.stamp = 'data:image/png;base64,QQ=='
  for (const row of legacy.items) delete row.extra
  assert.ok(isDocument(legacy))
  const restored = upgrade(legacy)
  assert.equal(restored.stamp, legacy.stamp)
  assert.equal(restored.signature, '')
  assert.deepEqual(restored.items[0].extra, [])
  restored.marks.signature = { page: 2, x: 0.5, y: 0.6, width: 30 }
  assert.ok(isDocument(restored))
  assert.equal(isDocument({ ...restored, signature: 'assets/prm.png' }), false)
  assert.equal(isDocument({ ...restored, columns: [{ label: '', slot: 0, weight: 14 }] }), false)
  restored.marks.signature.y = 1.1
  assert.equal(isDocument(restored), false)
})
