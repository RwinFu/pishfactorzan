import { baseLabels, removeColumn, setColumn } from './columns.mjs'
import { markNames, enableDragging } from './marks.mjs'
import {
  converted,
  defaultMark,
  blank,
  amount,
  fa,
  latin,
  money,
  calculate,
  validate,
  item,
  today,
} from './model.mjs'
import { applyBrand, brands, demo, profile, saveBrand, letterNumber } from './brands.mjs'
import { editOnPage, paginate, sizePaper, updateValue } from './paper.mjs'
import { header, editor, esc, icon, btn, input } from './ui.mjs'
import * as db from './store.mjs'

const $ = (s) => document.querySelector(s)
const modal = $('dialog')
const main = $('main')
$('#header').innerHTML = header
let doc,
  key,
  revision,
  saved = false,
  conflict = false,
  skipped = 0,
  editKey = null
let past = [],
  future = [],
  toastTimer,
  dialogActions = {}
const historyLimit = 60
let paperMode = true

function toast(msg) {
  $('#toast').textContent = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => ($('#toast').textContent = ''), 3800)
}
function show(title, body, actions = {}, cls = '') {
  dialogActions = actions
  modal.className = cls
  modal.innerHTML = `<div class="between modal-title"><h2 id="modal-title">${esc(title)}</h2>${btn('close', 'x', 'بستن', 'square')}</div><div class="body">${body}</div>`
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function confirmAction(title, message, label, fn) {
  show(
    title,
    `<p>${esc(message)}</p><div class="bottom">${btn('confirm', null, label, 'primary')}${btn('close', null, 'انصراف', 'outline')}</div>`,
    {
      confirm: () => {
        modal.close()
        fn()
      },
    },
  )
}
function list() {
  try {
    const data = db.records()
    skipped = data.skipped
    return data.list
  } catch {
    return []
  }
}
function persist() {
  saved = false
  try {
    const rev = db.save(key, doc, revision)
    if (rev) {
      revision = rev
      saved = true
      conflict = false
    } else conflict = true
  } catch {
    /* Recovery actions remain available when storage is full or disabled. */
  }
}
function openDoc(row) {
  key = row?.id ?? db.id()
  revision = row?.rev ?? null
  doc = row.doc
  doc.brand ??= ''
  past = []
  future = []
  editKey = null
  conflict = false
  modal.close()
  if (revision) {
    db.selectRecord(key)
    saved = true
  } else persist()
  render()
  window.scrollTo(0, 0)
}
function render() {
  main.innerHTML = editor(doc, paperMode)
  refresh()
}
function refresh() {
  const sums = calculate(doc)
  const invalid = sums.lines.includes(null)
  sums.lines.forEach((value, i) => ($('#line' + i).textContent = money(value, doc.currency)))
  for (const field of ['gross', 'lineOff', 'discount', 'tax', 'total']) {
    $('#' + field).textContent = money(
      invalid || sums.errors[field] || (field === 'tax' && sums.errors.discount) ? null : sums[field],
      doc.currency,
    )
  }
  $('#line-discount').hidden = !sums.lineOff
  $('[data-action="undo"]').disabled = !past.length
  $('[data-action="redo"]').disabled = !future.length
  $('#status').innerHTML = saved ? icon('circle-check') + 'ذخیره شد' : icon('circle-alert') + 'ذخیره نشد'
  $('#status').classList.toggle('error', !saved)
  $('#warning').innerHTML =
    (!saved
      ? `<div>${conflict ? 'این سند در تب دیگری تغییر کرده یا حذف شده است.' : 'فضای ذخیره مرورگر پر یا مسدود است.'} ${btn('recover', null, conflict ? 'ذخیره به‌عنوان کپی' : 'تلاش دوباره')} ${btn('export-one', null, 'دانلود سند')}</div>`
      : '') + (skipped ? 'بعضی سندهای ذخیره‌شده خوانده نشدند و بدون تغییر باقی ماندند.' : '')
  main.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'))
  for (const name in sums.errors) {
    const el = $('[data-key="' + name + '"]')
    if (el.value.trim()) el.setAttribute('aria-invalid', 'true')
  }
  if (!saved) $('#warning').setAttribute('tabindex', '-1')
  drawPages(sums)
}
function drawPages(sums = calculate(doc)) {
  paginate(doc, sums)
  const errors = validate(doc, sums)
  $('#paper').dataset.invalid = String(Object.keys(errors).length > 0)
  const numericErrors = sums.errors
  for (const name in errors) {
    const target = document.querySelector('[data-edit="' + name + '"]')
    if (target && name in numericErrors) target.setAttribute('aria-invalid', 'true')
  }
  if ($('#paper').dataset.overflow === 'true')
    $('#warning').append(
      'متن یک بخش از فضای چاپ بزرگ‌تر است. متن را کوتاه کنید یا چاپ فشرده را انتخاب کنید.',
    )
}
function change(fn, field = null) {
  if (!field || field !== editKey) {
    past.push(structuredClone(doc))
    if (past.length > historyLimit) past.shift()
  }
  editKey = field
  future = []
  fn()
  persist()
  if (field) refresh()
  else render()
}
function travel(from, to) {
  if (!from.length) return
  editKey = null
  to.push(doc)
  doc = from.pop()
  persist()
  render()
}

main.addEventListener('input', (e) => {
  const el = e.target,
    k = el.dataset.key ?? el.dataset.path
  if (!k) return
  if (k === 'layout') {
    const next = el.value
    change(() => {
      const previous = doc.brand && profile(doc.brand, doc.layout)
      const preset = doc.brand && profile(doc.brand, next)
      if (doc.title === 'پیش‌فاکتور' || doc.title === 'پیشنهاد مالی')
        doc.title = next === 'offer' ? 'پیشنهاد مالی' : 'پیش‌فاکتور'
      if (previous && doc.notes === previous.notes) doc.notes = preset.notes
      if (next === 'offer' && preset && !doc.letter.website) {
        doc.letter = { ...doc.letter, website: preset.letter.website, fax: preset.letter.fax }
        if (!doc.seller.postal && doc.seller.name === preset.seller.name)
          doc.seller.postal = preset.seller.postal
      }
      doc.layout = next
    })
    return
  }
  if (k === 'currency') {
    const currency = el.value
    el.value = doc.currency
    if ([doc.currency, currency].includes('یورو')) {
      confirmAction(
        'تغییر واحد پول به ' + currency,
        'مبالغ بدون تبدیل نرخ ارز با واحد جدید نمایش داده می‌شوند. قیمت‌ها را پیش از چاپ بررسی کنید.',
        'فقط تغییر واحد',
        () => change(() => (doc.currency = currency)),
      )
      return
    }
    const copy = converted(doc)
    show(
      'تغییر واحد پول به ' + currency,
      `<p>با تبدیل مبالغ، قیمت‌های واحد، هزینه ارسال و تخفیف ثابت بر اساس هر تومان معادل ۱۰ ریال محاسبه می‌شوند. درصدها ثابت می‌مانند.</p>
      ${copy ? '' : '<p class="error">تبدیل بدون گرد کردن ممکن نیست. مبالغ ورودی را بررسی کنید.</p>'}
      <div class="bottom">${btn('convert', null, 'تبدیل مبالغ', 'primary', copy ? '' : 'disabled')}${btn('relabel', null, 'فقط تغییر واحد', 'outline')}</div>`,
      {
        convert: () => {
          modal.close()
          change(() => (doc = copy))
        },
        relabel: () => {
          modal.close()
          change(() => (doc.currency = currency))
        },
      },
    )
    return
  }
  if (k === 'mode')
    return change(() => {
      doc.mode = el.value
      doc.discount = '0'
    })
  const value =
    el.type === 'checkbox'
      ? el.checked
      : el.dataset.num || k === 'number'
        ? latin(el.value).replace('٫', '.')
        : el.value
  change(() => {
    updateValue(doc, k, value)
    if (el.id === 'inline') {
      const field = main.querySelector('[data-key="' + k + '"]')
      if (field)
        field.value =
          field.dataset.num === 'money' && amount(value, doc.currency) !== null
            ? money(amount(value, doc.currency), doc.currency)
            : field.dataset.num || k === 'number'
              ? fa(value)
              : value
    }
  }, k)
})
main.addEventListener('focusin', ({ target: el }) => {
  if (el.dataset.num === 'money') {
    const n = amount(el.value, doc.currency)
    if (n !== null) el.value = latin(el.value).replace(/[٬,]/g, '').replace('٫', '.')
    el.select()
  } else if (el.dataset.num) el.select()
})
main.addEventListener('focusout', ({ target: el }) => {
  editKey = null
  if (!el.dataset.num) return
  const n = el.dataset.num === 'money' ? amount(el.value, doc.currency) : null
  el.value = n === null ? fa(el.value) : money(n, doc.currency)
})
function parties(which) {
  const previous = []
  const seen = new Set()
  for (const row of list()) {
    const p = row.doc[which]
    const signature = JSON.stringify(p)
    if (row.id === key || row.doc.sample || !p.name || seen.has(signature)) continue
    seen.add(signature)
    previous.push(p)
  }
  const reuse = previous.length
    ? `<select id="previous" aria-label="انتخاب از بایگانی"><option value="">انتخاب از بایگانی</option>${previous.map((p, i) => `<option value="${i}">${esc(p.name)} ‌ ${esc(p.phone)}</option>`).join('')}</select>`
    : ''
  const fields = {
    name: 'نام شخص یا شرکت',
    phone: 'شماره تماس',
    id: 'کد ملی یا شناسه اقتصادی',
    postal: 'کد پستی',
    email: 'ایمیل',
    address: 'نشانی',
  }
  show(
    'مشخصات ' + (which === 'seller' ? 'فروشنده' : 'خریدار'),
    `<form class="party-form">${reuse}${Object.entries(fields)
      .map(
        ([k, label]) =>
          `<label>${label}${input(k, doc[which][k], label, k === 'name' ? 'required maxlength="120"' : k === 'address' ? 'maxlength="450"' : 'maxlength="100"')}</label>`,
      )
      .join(
        '',
      )}<div class="bottom"><button class="primary">ثبت تغییرات</button>${btn('close', null, 'انصراف', 'outline')}</div></form>`,
  )
  if (previous.length)
    $('#previous').onchange = (e) => {
      const p = previous[e.target.value] ?? doc[which]
      for (const el of modal.querySelectorAll('input')) el.value = p[el.dataset.key]
    }
  modal.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    const p = Object.fromEntries(
      [...modal.querySelectorAll('input')].map((el) => [el.dataset.key, el.value.trim()]),
    )
    if (!p.name) return modal.querySelector('input').focus()
    modal.close()
    change(() => (doc[which] = p))
  }
  modal.querySelector('input').focus()
}
function catalog(i) {
  const entries = []
  const seen = new Set()
  for (const row of list()) {
    if (row.doc.sample || row.doc.currency !== doc.currency) continue
    for (const r of row.doc.items) {
      const signature = JSON.stringify([r.name, r.unit, r.price, r.maker, r.lead])
      if (!r.name.trim() || amount(r.price, doc.currency) === null || seen.has(signature)) continue
      seen.add(signature)
      entries.push(r)
    }
  }
  show(
    'انتخاب کالا از بایگانی',
    `<p>شرح، واحد و قیمت جایگزین می‌شوند. تعداد و درصد تخفیف ردیف حفظ می‌شوند.</p>
    <input id="lookup" type="search" aria-label="جستجوی کالا" placeholder="جستجوی کالا یا خدمت"><div id="options"></div>`,
    {
      choose: (index) => {
        const { name, unit, price, maker, lead } = entries[index]
        modal.close()
        change(() => Object.assign(doc.items[i], { name, unit, price, maker, lead }))
      },
    },
  )
  const search = $('#lookup')
  search.oninput = () => {
    $('#options').innerHTML =
      entries
        .map((r, j) =>
          latin(r.name).toLowerCase().includes(latin(search.value.trim()).toLowerCase())
            ? `<div class="record" data-row="${j}"><button data-action="choose"><strong>${esc(r.name)} ${esc(r.maker)}</strong><small>${esc(r.unit)} ‌ | ‌ ${money(amount(r.price, doc.currency), doc.currency)} ${doc.currency}</small></button></div>`
            : '',
        )
        .join('') || '<p>کالایی با این واحد پول در اسناد شما پیدا نشد.</p>'
  }
  search.oninput()
  search.focus()
}
function rowMenu(i) {
  const end = doc.items.length - 1
  const move = (delta) => {
    modal.close()
    change(() => doc.items.splice(i + delta, 0, doc.items.splice(i, 1)[0]))
  }
  show(
    'ردیف ' + fa(i + 1),
    `<div class="options">${btn('catalog', 'archive', 'انتخاب کالا از بایگانی')}${btn('copy', 'copy', 'تکثیر ردیف')}${btn('up', 'arrow-up', 'انتقال به بالا', '', !i ? 'disabled' : '')}${btn('down', 'arrow-down', 'انتقال به پایین', '', i === end ? 'disabled' : '')}${btn('remove', 'trash-2', 'حذف ردیف', 'danger')}</div>`,
    {
      remove: () => {
        modal.close()
        actions.remove(i)
      },
      catalog: () => catalog(i),
      up: () => move(-1),
      down: () => move(1),
      copy: () => {
        modal.close()
        change(() => doc.items.splice(i + 1, 0, structuredClone(doc.items[i])))
      },
    },
  )
}
function output() {
  if ($('#paper').dataset.overflow === 'true')
    return toast('محتوا جا نمی‌شود. متن را کوتاه کنید یا چاپ فشرده را انتخاب کنید.')

  const errors = validate(doc)
  const field = Object.keys(errors)[0]
  if (field) {
    const path = ['buyer', 'seller'].includes(field) ? field + '.name' : field
    const el =
      (paperMode && $('[data-edit="' + path + '"]')) ||
      $('[data-key="' + field + '"]') ||
      $('[data-action="' + field + '"]')
    el?.setAttribute('aria-invalid', 'true')
    el?.focus()
    toast(errors[field])
    return
  }
  modal.close()
  document.title = doc.title + ' ' + doc.number
  window.print()
  document.title = 'فاکتوریار | ساخت پیش‌فاکتور'
}
function selectBrand(id) {
  if (doc.brand === id) return
  const swap = () => change(() => applyBrand(doc, id))
  if (doc.stamp || doc.signature || (!doc.sample && (doc.seller.name || doc.bank || doc.notes))) {
    confirmAction(
      'تغییر سربرگ به ' + brands[id].name,
      'فروشنده، لوگو، مهر و امضا، شرایط، اعتبار و اطلاعات پرداخت از قالب جایگزین می‌شوند. خریدار و اقلام حفظ می‌شوند.',
      'تغییر سربرگ',
      swap,
    )
  } else swap()
}
function storeBrand() {
  if (validate(doc).days) return toast(validate(doc).days)
  if (!doc.seller.name.trim()) return toast('نام فروشنده را وارد کنید.')
  confirmAction(
    'ذخیره قالب ' + brands[doc.brand].name,
    'مشخصات فروشنده، لوگو، رنگ، مهر و امضا و جای آن‌ها، ستون‌های دلخواه، شرایط، اعتبار و اطلاعات پرداخت برای سندهای جدید در این مرورگر ذخیره می‌شوند.',
    'ذخیره قالب',
    () => {
      try {
        saveBrand(doc)
        toast('قالب ذخیره شد.')
      } catch {
        toast('فضای مرورگر برای ذخیره قالب کافی نیست.')
      }
    },
  )
}
function columnDialog(index = doc.columns.length) {
  const existing = doc.columns[index]
  const current = existing ?? { label: '', slot: 2, weight: 14 }
  const options = (values, selected) =>
    values
      .map(
        ([id, text]) =>
          `<option value="${id}" ${selected === id ? 'selected' : ''}>${esc(text)}</option>`,
      )
      .join('')
  const entries = doc.columns
    .map(
      (c, i) =>
        `<div class="column-entry" data-row="${i}">${btn('edit', 'pencil', c.label)}${btn('remove', 'trash-2', 'حذف ' + c.label, 'danger square')}</div>`,
    )
    .join('')
  const remove = (i) =>
    confirmAction(
      'حذف ستون',
      `ستون «${doc.columns[i].label}» با تمام مقادیر آن حذف شود؟`,
      'حذف ستون',
      () => change(() => removeColumn(doc, i)),
    )
  show(
    existing ? 'ویرایش ستون' : 'افزودن ستون',
    `
    <form class="column-form">
      <label>عنوان ستون<input id="column-label" maxlength="60" required dir="auto" placeholder="مثلاً کد فنی" value="${esc(current.label)}"></label>
      <label>محل ستون<select id="column-slot">${options(
        baseLabels(doc.layout).map((text, i) => [i + 1, 'بعد از ' + text]),
        current.slot,
      )}</select></label>
      <label>عرض نسبی<select id="column-width">${options(
        [
          [9, 'باریک'],
          [14, 'معمولی'],
          [21, 'عریض'],
        ],
        current.weight,
      )}</select></label>
      <p>مقدار هر ردیف را روی برگه وارد کنید. این ستون در محاسبهٔ مبلغ دخالت ندارد.</p>
      <div class="bottom"><button type="submit" class="primary">${existing ? 'ثبت تغییرات' : 'افزودن ستون'}</button>
      ${existing ? btn('delete', 'trash-2', 'حذف ستون', 'danger') : btn('close', null, 'انصراف', 'outline')}</div>
    </form>${!existing && entries ? '<hr><h3>ستون‌های دلخواه</h3>' + entries : ''}`,
    { edit: (i) => columnDialog(i), remove, delete: () => remove(index) },
  )
  const name = $('#column-label')
  name.focus()
  name.select()
  modal.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    const label = name.value.trim()
    if (!label) return name.focus()
    const column = {
      label,
      slot: Number($('#column-slot').value),
      weight: Number($('#column-width').value),
    }
    modal.close()
    change(() => setColumn(doc, index, column))
    const target = $(paperMode ? `[data-edit="0.extra.${index}"]` : `[data-key="0.extra.${index}"]`)
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    target.focus({ preventScroll: true })
  }
}
function imageDialog(prop) {
  const title = markNames[prop] ?? 'لوگو'
  const mark = doc.marks[prop]
  const pages = $('#paper').children.length
  const placement = mark
    ? `<div class="placement">
    <label>عرض کادر تصویر <output id="mm">${fa(mark.width)}</output> میلی‌متر
    <input type="range" id="mark-width" min="18" max="90" value="${mark.width}"></label>
    ${pages > 1 || mark.page ? `<label>محل تصویر<select id="mark-page"><option value="0">صفحهٔ آخر</option>${Array.from({ length: pages }, (_, i) => `<option value="${i + 1}" ${i + 1 === mark.page ? 'selected' : ''}>صفحهٔ ${fa(i + 1)}</option>`).join('')}</select></label>` : ''}
    <p>برای جابه‌جایی، تصویر را روی برگه بکشید. با کلیدهای جهت‌نما هم می‌توانید جای آن را دقیق تنظیم کنید.</p>
    <div class="bottom">${btn('apply', null, 'اعمال تنظیمات', 'primary')}${btn('reset', 'rotate-ccw', 'جای پیش‌فرض', 'outline')}</div></div>`
    : ''
  const apply = (data) => {
    const width = Number($('#mark-width')?.value),
      page = Number($('#mark-page')?.value ?? 0)
    modal.close()
    change(() => {
      if (data) doc[prop] = data
      if (mark) Object.assign(mark, { width, page })
    })
    if (paperMode && mark)
      $(`[data-mark="${prop}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  show(
    title,
    `<p>فایل PNG، JPEG یا WebP تا ۵ مگابایت${prop === 'stamp' ? ' • اگر مهر و امضا در یک فایل هستند، همان فایل را اینجا انتخاب کنید.' : ''}</p>
    <input type="file" id="image" aria-label="انتخاب تصویر" accept="image/png,image/jpeg,image/webp"><p class="error"></p>
    ${doc[prop] ? btn('clear', 'trash-2', 'حذف ' + title, 'danger') : ''}${placement}`,
    {
      apply: () => apply(),
      reset: () => {
        modal.close()
        change(() => Object.assign(mark, { x: -1, y: -1, page: 0 }))
      },
      clear: () => {
        modal.close()
        change(() => {
          doc[prop] = ''
          if (mark) doc.marks[prop] = defaultMark(prop)
        })
      },
    },
  )
  if (mark) $('#mark-width').oninput = (e) => ($('#mm').textContent = fa(e.target.value))

  const el = $('#image')
  el.onchange = async () => {
    const file = el.files[0]
    if (!file) return
    try {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5242880)
        throw Error()
      const img = await createImageBitmap(file)
      const scale = Math.min(1, 340 / img.width, 190 / img.height)
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(img.width * scale))
      canvas.height = Math.max(1, Math.round(img.height * scale))
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      img.close()
      if (modal.open && el.isConnected) {
        apply(canvas.toDataURL())
      }
    } catch {
      if (el.isConnected) modal.querySelector('.error').textContent = 'تصویر معتبر و کم‌حجم انتخاب کنید.'
    }
  }
}
function create(copy = false, source = doc) {
  const rows = list()
  const serial = db.nextNumber(rows)
  const number = source.layout === 'invoice' ? serial : letterNumber(serial)
  const fresh = blank(number)
  fresh.layout = source.layout
  if (fresh.layout === 'invoice') fresh.title = 'پیش‌فاکتور'
  if (copy) Object.assign(fresh, structuredClone(source), { number, date: today() })
  else if (source.brand) {
    applyBrand(fresh, source.brand, true)
    fresh.currency = source.currency
  } else if (!source.sample) {
    for (const k of [
      'seller',
      'letter',
      'logo',
      'stamp',
      'signature',
      'marks',
      'columns',
      'currency',
      'color',
      'title',
      'signatures',
      'compact',
      'bank',
    ])
      fresh[k] = structuredClone(source[k])
    fresh.items[0].extra = fresh.columns.map(() => '')
  } else {
    applyBrand(fresh, 'prm', true)
    fresh.currency = 'یورو'
  }
  openDoc({ doc: fresh })
}
function archive() {
  const rows = list()
  show(
    'بایگانی پیش‌فاکتورها',
    `<input id="search" type="search" placeholder="جستجوی شماره، نام خریدار یا تاریخ…" aria-label="جستجو"><div id="results"></div>`,
    {},
    'library',
  )
  const search = $('#search')
  function display() {
    $('#results').innerHTML =
      rows
        .map(({ doc: d, id }, i) => {
          if (
            !latin([d.number, d.date, d.buyer.name, d.seller.name].join(' '))
              .toLowerCase()
              .includes(latin(search.value.trim()).toLowerCase())
          )
            return ''
          return `<div class="record" data-row="${i}"><button data-action="load"><strong>${esc(d.buyer.name || 'بدون نام')} ${id === key ? '• جاری' : ''}</strong>
      <small>${esc(fa(d.number))} ‌ | ‌ ${esc(fa(d.date))} ‌ | ‌ ${money(calculate(d).total, d.currency)} ${d.currency}</small></button>
      ${btn('copy', 'copy', 'تکثیر سند', 'square')}${btn('download', 'download', 'دانلود سند', 'square')}${btn('delete', 'trash-2', 'حذف سند', 'square danger')}</div>`
        })
        .join('') || '<p>سندی پیدا نشد.</p>'
  }
  dialogActions = {
    load: (i) => openDoc(rows[i]),
    copy: (i) => create(true, rows[i].doc),
    download: (i) => download([rows[i].doc]),
    delete: (i) =>
      confirmAction(
        'حذف سند',
        'سند شماره ' + fa(rows[i].doc.number) + ' از این مرورگر حذف شود؟',
        'حذف',
        () => {
          try {
            db.remove(rows[i])
            if (rows[i].id === key) openDoc(list()[0] || { doc: blank('1001') })
            archive()
          } catch {
            toast('سند تغییر کرده است. بایگانی را دوباره باز کنید.')
          }
        },
      ),
  }
  search.oninput = display
  display()
  search.focus()
}
function download(docs) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ format: 'factor-yar:1', docs })], { type: 'application/json' }),
  )
  a.download = 'factor-yar-' + today().replaceAll('/', '-') + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
function backup() {
  show(
    'پشتیبان‌گیری و بازیابی',
    `<p>اسناد فقط در همین مرورگر ذخیره می‌شوند. پیش از پاک کردن داده‌ها یا تغییر دستگاه، یک نسخه پشتیبان بگیرید. فایل شامل اطلاعات طرفین و تصاویر است و رمزگذاری نمی‌شود.</p>
    ${btn('export', 'download', 'دانلود همه اسناد', 'primary')}<hr><h3>بازیابی از فایل</h3><p>سندهای فایل JSON به‌صورت کپی اضافه می‌شوند. سندهای فعلی حفظ می‌شوند.</p>
    <input type="file" id="restore" accept=".json,application/json" aria-label="فایل پشتیبان"><p class="error"></p>`,
    {
      export: () => download([...list().map((r) => r.doc), ...(saved ? [] : [doc])]),
    },
  )
  const el = $('#restore')
  el.onchange = async () => {
    const file = el.files[0]
    if (!file) return
    try {
      if (file.size > 15 * 1024 * 1024) throw Error()
      const raw = await file.text()
      if (!modal.open || !el.isConnected) return
      const count = db.restore(raw)
      modal.close()
      toast(fa(count) + ' سند به بایگانی اضافه شد.')
    } catch {
      if (el.isConnected)
        modal.querySelector('.error').textContent = 'فایل نامعتبر است یا فضای کافی وجود ندارد.'
    }
  }
}
function help() {
  show(
    'راهنمای فاکتوریار',
    `<h3>شروع کار</h3><p>روی متن یا اعداد برگه A4 بزنید و همان‌جا ویرایش کنید. برای تنظیم اندازه روی درصد بزرگ‌نمایی بزنید. «ویرایش فرم» همه فیلدها را نشان می‌دهد. سند اول نمونه است. پیش از ساخت سند جدید، با «ذخیره قالب» اطلاعات فروشنده و شرایط دلخواه را برای سربرگ انتخابی ذخیره کنید. از بایگانی می‌توانید یک سند را تکثیر کنید.</p>
  <h3>قالب پیشنهاد مالی</h3><p>مخاطب، متن نامه، برند تجاری، زمان تحویل و اطلاعات پایین نامه را مستقیم روی صفحه ویرایش کنید. هر خط توضیحات یک بند است. جمع نهایی در ستون کناری محاسبه می‌شود. در صورت اعمال تخفیف، مالیات یا ارسال، خلاصه نیز چاپ می‌شود. در غیر این صورت «چاپ جمع نهایی» اختیاری است. برای مهر و امضا روی قسمت پایین سمت چپ برگه بزنید.</p>
  <h3>ستون، مهر و امضا</h3><p>با «افزودن ستون» نام، جایگاه و عرض ستون متنی را تعیین کنید. برای ویرایش یا حذف آن روی عنوان ستون بزنید. مهر و امضا را جداگانه اضافه کنید و هر کدام را با ماوس یا انگشت بکشید. روی تصویر بزنید تا اندازه و شمارهٔ صفحه را تغییر دهید. جای خالی مهر و امضا چاپ نمی‌شود.</p>
  <h3>ویرایش و محاسبات</h3><p>روی مشخصات طرفین و خانه‌های جدول بزنید. منوی سه نقطه هر ردیف برای جابه‌جایی، تکثیر و انتخاب کالا از بایگانی است. تخفیف ردیف‌ها پیش از تخفیف کل اعمال می‌شود. مالیات روی مانده محاسبه و ارسال در آخر اضافه می‌شود. مبالغ یورو تا دو رقم اعشار و ریال و تومان بدون اعشار محاسبه می‌شوند.</p>
  <h3>خروجی PDF</h3><p>پس از انتخاب چاپ و PDF، در پنجره چاپ گزینه Save as PDF و اندازه A4، مقیاس ۱۰۰٪ و حاشیه صفر را انتخاب کنید. سربرگ و پابرگ مرورگر را خاموش کنید.</p><p>اسناد در این مرورگر ذخیره می‌شوند. برای نگهداری بلندمدت از بایگانی پشتیبان بگیرید.</p>`,
  )
}
enableDragging(main, imageDialog, (kind, point) => change(() => Object.assign(doc.marks[kind], point)))
const actions = {
  editor: () => window.scrollTo(0, 0),
  help,
  backup,
  archive,
  new: () => create(),
  undo: () => travel(past, future),
  redo: () => travel(future, past),
  seller: () => parties('seller'),
  buyer: () => parties('buyer'),
  add: () => {
    change(() => doc.items.push({ ...item(), extra: doc.columns.map(() => '') }))
    const path = doc.items.length - 1 + '.name'
    if (paperMode) {
      const target = $('[data-edit="' + path + '"]')
      target.scrollIntoView({ block: 'center' })
      editOnPage(doc, target)
    } else $('[data-key="' + path + '"]').focus()
  },
  remove: (i) =>
    change(() => {
      doc.items.splice(i, 1)
      if (!doc.items.length) doc.items.push({ ...item(), extra: doc.columns.map(() => '') })
    }),
  row: rowMenu,
  color: (_, el) => change(() => (doc.color = el.dataset.color)),
  logo: () => imageDialog('logo'),
  stamp: () => imageDialog('stamp'),
  signature: () => imageDialog('signature'),
  columns: () => columnDialog(),
  'edit-column': (_, el) => columnDialog(Number(el.dataset.column)),
  preview: () => {
    paperMode = !paperMode
    render()
  },
  print: output,
  whole: () => sizePaper('whole'),
  currency: () => {
    const field = $('[data-key="currency"]')
    field.scrollIntoView({ block: 'center' })
    field.focus()
    try {
      field.showPicker?.()
    } catch {
      /* Embedded browsers can require a direct tap. */
    }
  },
  smaller: () => sizePaper(-1),
  bigger: () => sizePaper(1),
  fit: () => sizePaper('fit'),
  brand: (_, el) => selectBrand(el.dataset.brand),
  'save-brand': storeBrand,
  recover: () => {
    if (conflict) {
      key = db.id()
      revision = null
      conflict = false
    }
    persist()
    refresh()
  },
  'export-one': () => download([doc]),
}
document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-edit]')
  if (target && !modal.open) return editOnPage(doc, target)
  const el = e.target.closest('[data-action]')
  if (!el) return
  const action = el.dataset.action
  const index = Number(el.closest('[data-row]')?.dataset.row)
  if (modal.open) {
    if (action === 'close') modal.close()
    else dialogActions[action]?.(index, el)
    return
  }
  if (!saved && ['new', 'archive'].includes(action)) {
    $('#warning').focus()
    return confirmAction(
      'سند ذخیره نشده است',
      'با ادامه، تغییرات ذخیره‌نشده از دست می‌روند. پیش از ادامه می‌توانید با انصراف و انتخاب دانلود سند نسخهٔ پشتیبان بگیرید.',
      'ادامه بدون ذخیره',
      () => actions[action](),
    )
  }
  actions[action]?.(index, el)
})
window.addEventListener('beforeunload', (e) => {
  if (!saved) {
    e.preventDefault()
    e.returnValue = true
  }
})
window.addEventListener('storage', (e) => {
  if (e.key === null || e.key === 'factor-yar:1:' + key) {
    if (e.newValue && JSON.parse(e.newValue).rev === revision) return
    conflict = true
    saved = false
    refresh()
  }
})
main.addEventListener('keydown', (e) => {
  if (e.target.dataset.edit && ['Enter', ' '].includes(e.key)) {
    e.preventDefault()
    editOnPage(doc, e.target)
  }
})
window.addEventListener('resize', () => sizePaper())
document.fonts.addEventListener('loadingdone', () => drawPages())
const rows = list()
let current
try {
  current = db.current()
} catch {
  /* storage disabled */
}
const initial = rows.find((row) => row.id === current) || rows[0]
if (initial) openDoc(initial)
else {
  const sample = demo()
  openDoc({ doc: sample })
}
