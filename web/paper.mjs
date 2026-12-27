import { orderedColumns } from './columns.mjs'
import { renderMarks } from './marks.mjs'
import { fa, money, parse, amount } from './model.mjs'
import { btn, esc } from './ui.mjs'
import { logoUrl } from './brands.mjs'

const $ = (s) => document.querySelector(s)
export function valueAt(doc, path) {
  const [a, b, c] = path.split('.')
  if (b === 'extra') return doc.items[a].extra[c]
  if (!b) return doc[a]
  return (/^\d+$/.test(a) ? doc.items[a] : doc[a])[b]
}
export function updateValue(doc, path, value) {
  const [a, b, c] = path.split('.')
  if (b === 'extra') doc.items[a].extra[c] = value
  else if (!b) doc[a] = value
  else (/^\d+$/.test(a) ? doc.items[a] : doc[a])[b] = value
}
function element(html) {
  const template = document.createElement('template')
  template.innerHTML = html.trim()
  return template.content.firstElementChild
}

let zoom = null,
  whole = false
export function sizePaper(direction) {
  const bounds = $('.bounds'),
    stack = $('.stack'),
    canvas = $('.canvas')
  if (!stack || !stack.offsetWidth) return
  const fit = Math.min(1, (canvas.clientWidth - 4) / stack.offsetWidth)
  if (direction === 'whole') {
    whole = !whole
    zoom = null
  } else if (direction) whole = false
  if (direction === 'fit') zoom = null
  else if (typeof direction === 'number')
    zoom = Math.min(1.75, Math.max(0.35, (zoom ?? fit) + direction * 0.1))
  const full = $('[data-action=whole]')
  full.textContent = whole ? 'نمای عادی' : 'کل برگه'
  full.setAttribute('aria-pressed', String(whole))
  $('.desk').classList.toggle('whole', whole)
  const scale = whole
    ? Math.min(
        fit,
        Math.max(260, innerHeight - $('.paper-tools').offsetHeight - 54) / $('.sheet').offsetHeight,
      )
    : (zoom ?? fit)
  bounds.style.width = stack.offsetWidth * scale + 'px'
  bounds.style.height = stack.offsetHeight * scale + 'px'
  stack.style.transform = `scale(${scale})`
  $('#scale').textContent = fa(Math.round(scale * 100)) + '٪'
  placeInput()
  if (direction === 'whole' && whole) $('.desk').scrollIntoView({ block: 'start' })
}

function editable(key, value, label, cls = '') {
  return `<span tabindex="0" role="button" class="editable ${cls}" data-edit="${key}" aria-label="${esc(label)}" data-hint="${esc(label)}">${esc(value)}</span>`
}
function contact(doc, which, title) {
  const p = doc[which]
  const line = (k, label, value) =>
    `<div><span>${label}</span>${editable(which + '.' + k, value, label + ' ' + title, k === 'phone' || k === 'email' ? 'ltr' : '')}</div>`
  return `<section class="party-print">
    <strong data-action="${which}">${title}</strong>
    ${editable(which + '.name', p.name, 'نام ' + title, 'party-name')}
    ${line('phone', 'تلفن', fa(p.phone))}
    ${p.id ? line('id', 'شناسه', fa(p.id)) : ''}
    ${p.email ? line('email', 'ایمیل', p.email) : ''}
    ${line('address', 'نشانی', p.address)}
    ${p.postal ? line('postal', 'کد پستی', fa(p.postal)) : ''}
  </section>`
}
function offerSheet(d) {
  const l = d.letter
  return element(`<article class="sheet offer ${d.compact ? 'compact' : ''}" style="--ink:${d.color}">
    <div class="letterhead" data-logo="${d.logo === 'assets/prm.png' ? 'prm' : 'custom'}">
      <div class="letter-ref"><div>تاریخ: ${editable('date', fa(d.date), 'تاریخ صدور', 'ltr')}</div>
        <div>شماره نامه: ${editable('number', fa(d.number), 'شماره نامه')}</div></div>
      <div class="logo-print" data-action="logo">${d.logo ? `<img src="${logoUrl(d.logo)}" alt="لوگو">` : ''}</div>
    </div>
    <div class="flow"></div>
    <div class="letter-foot">
      <div class="letter-company">
        ${editable('seller.name', d.seller.name, 'نام فروشنده')}
        ${editable('letter.website', l.website, 'وب‌سایت', 'ltr')}
        ${editable('seller.email', d.seller.email, 'ایمیل', 'ltr')}
      </div>
      <div class="letter-address">
        <div>${editable('seller.address', fa(d.seller.address), 'نشانی فروشنده')}</div>
        <div class="optional">کد پستی: ${editable('seller.postal', fa(d.seller.postal), 'کد پستی', 'ltr')}</div>
        <div>تلفن: ${editable('seller.phone', fa(d.seller.phone), 'تلفن', 'ltr')} <span class="optional">فکس: ${editable('letter.fax', fa(l.fax), 'فکس', 'ltr')}</span></div>
      </div>
      <span class="page-number"></span>
    </div>
  </article>`)
}
function introduction(d) {
  const l = d.letter
  return element(`<div class="introduction">
    <div>${editable('letter.invocation', l.invocation, 'بسمه تعالی')}</div>
    <div class="offer-title">" ${editable('title', d.title, 'عنوان')} "</div>
    <div class="recipient">${editable('letter.addressTo', l.addressTo, 'خطاب')} ${editable('buyer.name', d.buyer.name, 'نام مخاطب')}</div>
    <div>${editable('letter.greeting', l.greeting, 'سلام')}</div>
    <div class="intro-text">${editable('letter.intro', l.intro, 'متن مقدمه')}</div>
  </div>`)
}
function offerTable(d) {
  return element(`<div class="offer-products"><table>
    <thead><tr><th>ردیف</th><th>شرح کالا</th><th>تعداد</th><th>برند تجاری</th><th>زمان تحویل</th>
    <th data-action="currency">قیمت واحد (${d.currency})</th><th data-action="currency">قیمت کل (${d.currency})</th></tr></thead>
    <tbody></tbody></table></div>`)
}
function offerRow(r, i, total, unit) {
  const price = amount(r.price, unit)
  const cell = (key, text, label, cls = '') => `<td>${editable(i + '.' + key, text, label, cls)}</td>`
  return element(`<tr data-row="${i}"><td><span class="row-index">${i + 1}<span class="margin-menu">${btn('row', 'ellipsis-vertical', 'عملیات ردیف ' + fa(i + 1), 'square')}</span></span></td>
    ${cell('name', r.name, 'شرح کالا', 'model-name')}
    ${cell('qty', fa(r.qty), 'تعداد')}
    ${cell('maker', r.maker, 'برند تجاری', 'model-name')}
    ${cell('lead', fa(r.lead), 'زمان تحویل')}
    ${cell('price', price === null ? r.price : money(price, unit, true), 'قیمت واحد', 'ltr')}
    <td dir="ltr">${money(total, unit, true)}${unit === 'یورو' && total !== null ? '  €' : ''}
    ${parse(r.off, 2) > 0n ? `<small dir="rtl">پس از ${esc(fa(r.off))}٪ تخفیف</small>` : ''}</td></tr>`)
}
function conditions(d) {
  return element(`<div class="conditions"><div>توضیحات :</div>
    <div class="optional">محل تحویل : ‌ ${editable('letter.delivery', d.letter.delivery, 'محل تحویل')}</div>
    <div class="optional">شرایط پرداخت : ‌ ${editable('letter.payment', d.letter.payment, 'شرایط پرداخت')}</div>
    ${d.bank ? editable('bank', d.bank, 'اطلاعات پرداخت') : ''}</div>`)
}
function closing(d) {
  return element(`<div class="closing">
    <div class="stamp-space"></div>
    <div>${editable('letter.closing', d.letter.closing, 'عبارت پایانی')}</div>
    <div>${editable('letter.signer', d.letter.signer, 'نام امضاکننده')}</div>
  </div>`)
}

function sheet(doc) {
  const logo = doc.logo ? `<img src="${logoUrl(doc.logo)}" alt="لوگو">` : ''
  return element(`<article class="sheet ${doc.compact ? 'compact' : ''}" style="--ink:${doc.color}">
    <div class="page-head">
      <div class="logo-print" data-action="logo">${logo}</div>
      ${editable('title', doc.title, 'عنوان سند', 'doc-title')}
      <div class="metadata">
        <div>شماره ${editable('number', fa(doc.number), 'شماره سند', 'ltr')}</div>
        <div>تاریخ ${editable('date', fa(doc.date), 'تاریخ صدور', 'ltr')}</div>
        <div>اعتبار <b>${editable('days', fa(doc.days), 'مدت اعتبار')} روز</b></div>
      </div>
    </div>
    <div class="flow"></div>
    <div class="page-foot"><b>${esc(doc.seller.name)}</b><span>${esc(doc.title)} ‌|‌ ${esc(fa(doc.number))}</span><span class="page-number"></span></div>
  </article>`)
}
function table(doc) {
  return element(`<div class="items-print"><div class="table-caption"><b>شرح کالا و خدمات</b><span data-action="currency">مبالغ به ${doc.currency}</span></div>
    <table><thead><tr><th>ردیف</th><th>شرح کالا یا خدمت</th><th>تعداد</th><th>واحد</th><th>قیمت واحد</th><th>تخفیف ٪</th><th>مبلغ کل</th></tr></thead><tbody></tbody></table></div>`)
}
function row(r, i, total, unit) {
  const field = (k, v, label) => `<td>${editable(i + '.' + k, v, label)}</td>`
  return element(`<tr data-row="${i}"><td><span class="row-index">${fa(i + 1)}<span class="margin-menu">${btn('row', 'ellipsis-vertical', 'عملیات ردیف ' + fa(i + 1), 'square')}</span></span></td>
    ${field('name', r.name, 'شرح کالا یا خدمت')}
    ${field('qty', fa(r.qty), 'تعداد')}
    ${field('unit', r.unit, 'واحد')}
    ${field('price', amount(r.price, unit) === null ? fa(r.price) : money(amount(r.price, unit), unit), 'قیمت واحد')}
    ${field('off', fa(r.off || '0'), 'تخفیف')}
    <td><b>${money(total, unit)}</b></td></tr>`)
}
function summary(d, s) {
  const pct = (k, label) => editable(k, fa(d[k] || 0), label) + '٪'
  const line = (label, n, cls = '') =>
    `<div class="sum-line ${cls}"><span>${label}</span><b>${n}</b></div>`
  const amt = (k) =>
    money(
      s.lines.includes(null) || s.errors[k] || (k === 'tax' && s.errors.discount) ? null : s[k],
      d.currency,
    )
  return element(`<div class="summary-print">
    <div class="payment"><h3>اطلاعات پرداخت</h3>${editable('bank', d.bank, 'شماره حساب یا شبا')}</div>
    <div class="amounts">
      ${line('جمع اقلام', amt('gross'))}
      ${s.lineOff ? line('تخفیف ردیف‌ها', amt('lineOff')) : ''}
      ${line('تخفیف کل ' + (d.mode === 'percent' ? pct('discount', 'تخفیف کل') : ''), d.mode === 'fixed' ? editable('discount', amt('discount'), 'تخفیف کل') : amt('discount'))}
      ${line('مالیات ' + pct('tax', 'مالیات'), amt('tax'))}
      ${line('هزینه ارسال', editable('shipping', amt('shipping'), 'هزینه ارسال'))}
      ${line('قابل پرداخت', money(s.total, d.currency) + ' ' + d.currency, 'grand')}
    </div>
  </div>`)
}

// Measure the actual print DOM in CSS millimetres. Scaling is applied to an
// ancestor only after layout so viewport width never changes page breaks.
export function paginate(doc, s) {
  const paper = $('#paper')
  const offer = doc.layout === 'offer'
  paper.replaceChildren()
  let flow,
    body,
    overflow = false
  const over = () => flow.scrollHeight > flow.clientHeight
  function page() {
    const article = offer ? offerSheet(doc) : sheet(doc)
    paper.append(article)
    flow = article.querySelector('.flow')
    if (flow.clientHeight < 220) overflow = true
  }
  function block(node) {
    flow.append(node)
    if (over() && flow.childElementCount > 1) {
      page()
      flow.append(node)
    }
    if (over()) overflow = true
  }
  const order = orderedColumns(doc)
  function arrange(tr, i) {
    const original = Array.from(tr.cells)
    tr.replaceChildren(
      ...order.map(({ base, custom }) => {
        if (base !== undefined) {
          original[base].dataset.base = base
          return original[base]
        }
        const label = doc.columns[custom].label
        if (i === undefined)
          return element(
            `<th><button type="button" class="edit-column" data-action="edit-column" data-column="${custom}" title="ویرایش ستون">${esc(label)}</button></th>`,
          )
        const path = i + '.extra.' + custom
        return element(`<td>${editable(path, doc.items[i].extra[custom], label, 'model-name')}</td>`)
      }),
    )
  }
  function startTable() {
    const t = offer ? offerTable(doc) : table(doc)
    if (doc.columns.length) {
      const grid = t.querySelector('table')
      grid.classList.add('with-extras')
      const total = order.reduce((n, col) => n + col.weight, 0)
      const group = document.createElement('colgroup')
      for (const col of order) {
        const node = document.createElement('col')
        node.style.width = (100 * col.weight) / total + '%'
        group.append(node)
      }
      grid.prepend(group)
      arrange(grid.tHead.rows[0])
    }
    flow.append(t)
    body = t.querySelector('tbody')
  }
  page()
  if (offer) block(introduction(doc))
  else
    block(
      element(
        `<div class="contacts">${contact(doc, 'seller', 'فروشنده')}${contact(doc, 'buyer', 'خریدار')}</div>`,
      ),
    )
  startTable()
  doc.items.forEach((r, i) => {
    const tr = (offer ? offerRow : row)(r, i, s.lines[i], doc.currency)
    if (doc.columns.length) arrange(tr, i)
    body.append(tr)
    if (over()) {
      if (body.children.length === 1) body.closest('.items-print, .offer-products').remove()
      page()
      startTable()
      body.append(tr)
      if (over()) overflow = true
    }
  })
  if (!offer || doc.showTotal || s.discount || s.tax || s.shipping || s.lineOff) {
    const totals = summary(doc, s)
    if (offer) totals.querySelector('.payment').remove()
    block(totals)
  }
  if (offer) block(conditions(doc))
  // Split long notes at the last fitting word, preserving explicit newlines.
  let remaining = doc.notes
  do {
    const node = offer
      ? element(`<div class="offer-terms">${editable('notes', remaining, 'شرایط فروش')}</div>`)
      : element(
          `<div class="terms"><h3>توضیحات و شرایط</h3>${editable('notes', remaining, 'شرایط فروش و تحویل')}</div>`,
        )
    const text = node.lastElementChild
    const setNotes = (value) => {
      if (!offer) {
        text.textContent = value
        return
      }
      text.innerHTML = value
        .split('\n')
        .map((line) => (line.trim() ? `<span>${esc(line)}</span>` : ''))
        .join('\n')
    }
    setNotes(remaining)
    flow.append(node)
    if (!over()) break
    const chars = Array.from(remaining)
    let low = 0,
      high = chars.length
    while (low < high) {
      const mid = Math.ceil((low + high) / 2)
      setNotes(chars.slice(0, mid).join(''))
      if (over()) high = mid - 1
      else low = mid
    }
    if (low < 30 && flow.childElementCount > 1) {
      node.remove()
      page()
      continue
    }
    if (!low) {
      overflow = true
      break
    }
    const cut = chars.lastIndexOf(' ', low - 1)
    if (cut > low * 0.8) low = cut + 1
    setNotes(chars.slice(0, low).join(''))
    remaining = chars.slice(low).join('')
    if (remaining) page()
  } while (remaining)
  if (offer && (doc.signatures || doc.stamp || doc.signature)) block(closing(doc))
  else if (doc.signatures || doc.stamp || doc.signature)
    block(
      element(`<div class="sign">
    <div>${doc.signatures ? 'مهر و امضای فروشنده' : ''}<div class="stamp-space"></div></div>
    ${doc.signatures ? '<div>امضای خریدار</div>' : ''}</div>`),
    )
  paper
    .querySelectorAll('.page-number')
    .forEach(
      (el, i) =>
        (el.textContent =
          offer && paper.children.length === 1
            ? ''
            : `صفحه ${fa(i + 1)} از ${fa(paper.children.length)}`),
    )
  $('#pages').textContent = fa(paper.children.length) + ' صفحه A4'
  paper.dataset.overflow = String(overflow)
  sizePaper()
  renderMarks(paper, doc)
}

function placeInput() {
  const input = $('#inline')
  if (!input) return
  const stack = $('.stack'),
    selector = '[data-edit="' + input.dataset.path + '"]'
  const target =
    document.querySelectorAll('.sheet')[input.dataset.page]?.querySelector(selector) || $(selector)
  if (!target) return
  const box = stack.getBoundingClientRect(),
    rect = target.getBoundingClientRect()
  const scale = box.width / stack.offsetWidth
  if (!scale) return
  const width = Math.min(
    stack.offsetWidth - 16,
    Math.max(rect.width / scale + 12, (input.tagName === 'TEXTAREA' ? 230 : 82) / scale),
  )
  const left = Math.max(
    8,
    Math.min(stack.offsetWidth - width - 8, (rect.right - box.left) / scale - width + 6),
  )
  const style = getComputedStyle(target)
  Object.assign(input.style, {
    top: (rect.top - box.top) / scale - 5 + 'px',
    left: left + 'px',
    width: width + 'px',
    fontSize: Math.max(parseFloat(style.fontSize), 14 / scale) + 'px',
    fontWeight: style.fontWeight,
    lineHeight: 1.55,
    textAlign: style.textAlign,
    direction: style.direction,
  })
  if (target.classList.contains('model-name')) {
    input.style.direction = ''
    input.dir = 'auto'
  }
  if (input.tagName === 'TEXTAREA') {
    input.style.height = 'auto'
    input.style.height = Math.min(220, Math.max(58, input.scrollHeight + 3)) + 'px'
  }
}

export function editOnPage(doc, el) {
  $('#inline')?.blur()
  const path = el.dataset.edit
  const pageIndex = [...document.querySelectorAll('.sheet')].indexOf(el.closest('.sheet'))
  const control = $('main [data-key="' + path + '"]')
  const multi =
    path === 'notes' ||
    path === 'letter.intro' ||
    path === 'bank' ||
    path.endsWith('.address') ||
    path.endsWith('.name')
  const input = document.createElement(multi ? 'textarea' : 'input')
  input.id = 'inline'
  input.dataset.page = pageIndex
  input.dataset.path = path
  input.maxLength = control?.maxLength > 0 ? control.maxLength : path.endsWith('address') ? 450 : 120
  input.value = valueAt(doc, path)
  input.setAttribute('aria-label', el.getAttribute('aria-label'))
  if (control?.dataset.num) {
    input.inputMode = control.inputMode
    input.dataset.num = control.dataset.num
  }
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return
    if (e.key === 'Tab') {
      e.preventDefault()
      const fields = [...document.querySelectorAll('[data-edit]')]
      const target =
        document
          .querySelectorAll('.sheet')
          [input.dataset.page]?.querySelector('[data-edit="' + path + '"]') ||
        fields.find((node) => node.dataset.edit === path)
      const next = fields[fields.indexOf(target) + (e.shiftKey ? -1 : 1)]
      input.blur()
      if (next) editOnPage(doc, next)
    } else if (e.key === 'Escape' || (e.key === 'Enter' && (!multi || e.ctrlKey))) {
      e.preventDefault()
      input.blur()
    }
  })
  input.addEventListener('blur', () => input.remove())
  $('.stack').append(input)
  placeInput()
  input.focus()
  input.select()
}
