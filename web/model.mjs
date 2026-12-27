export const colors = [
  '#087f69',
  '#2563eb',
  '#7954d6',
  '#d34c69',
  '#d57915',
  '#334155',
  '#163c88',
  '#009b9b',
]
export const currencies = ['تومان', 'ریال', 'یورو']
const digits = '۰۱۲۳۴۵۶۷۸۹'
export const fa = (s) => String(s).replace(/[0-9]/g, (c) => digits[c])
export const latin = (s) => String(s).replace(/[۰-۹٠-٩]/g, (c) => c.charCodeAt(0) & 15)
const formatter = new Intl.NumberFormat('fa-IR')
const western = new Intl.NumberFormat('en-US')
export const precision = (currency) => (currency === 'یورو' ? 2 : 0)
export const amount = (s, currency) => parse(s, precision(currency))
export function money(n, currency, english = false) {
  if (n == null) return '—'
  const eur = currency === 'یورو'
  if (!eur && !english) return formatter.format(n)
  if (!eur) return western.format(n)
  return western.format(n / 100n) + (n % 100n ? '.' + String(n % 100n).padStart(2, '0') : '')
}
const calendar = new Intl.DateTimeFormat('en-US-u-ca-persian', {
  timeZone: 'Asia/Tehran',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
export function today(date = new Date()) {
  const parts = Object.fromEntries(calendar.formatToParts(date).map((p) => [p.type, p.value]))
  return [parts.year, parts.month, parts.day].join('/')
}
export function validDate(s) {
  const [y, m, d] = latin(s).split('/').map(Number)
  if (!/^1[34]\d\d\/\d{1,2}\/\d{1,2}$/.test(latin(s)) || m < 1 || m > 12 || d < 1 || d > 31) return false
  // Locate the date using the browser's Persian calendar, including leap Esfand.
  const day = Math.min(6, m - 1) * 31 + Math.max(0, m - 7) * 30 + d - 1
  const expected = [y, String(m).padStart(2, '0'), String(d).padStart(2, '0')].join('/')
  return [19, 20, 21, 22].some(
    (start) => today(new Date(Date.UTC(y + 621, 2, start + day))) === expected,
  )
}
export const party = () => ({ name: '', phone: '', id: '', address: '', postal: '', email: '' })
export const item = (name = '', qty = '1', price = '', unit = 'عدد') => ({
  name,
  qty,
  price,
  unit,
  off: '0',
  maker: '',
  lead: '',
  extra: [],
})
export function letterFields() {
  return {
    invocation: 'بسمه تعالی',
    addressTo: 'حضور محترم',
    greeting: 'با سلام،',
    intro: 'احتراماً ضمن تشکر از ارسال استعلام، پیشنهاد قیمت برینگ‌ها به شرح ذیل تقدیم حضور می‌گردد.',
    delivery: 'تهران – ترخیص شده',
    payment: 'هفتاد درصد پیش پرداخت',
    closing: 'با آرزوی توفیق',
    signer: '',
    website: '',
    fax: '',
  }
}
export function defaultMark(kind) {
  return { x: -1, y: -1, page: 0, width: kind === 'stamp' ? 56 : 44 }
}
function additions() {
  return {
    columns: [],
    signature: '',
    marks: { stamp: defaultMark('stamp'), signature: defaultMark('signature') },
  }
}
// Existing documents retain their original layout and all previously entered values.
export function upgrade(d) {
  if (!d || !Array.isArray(d.items)) return d
  return {
    ...additions(),
    brand: '',
    layout: 'invoice',
    letter: letterFields(),
    showTotal: false,
    ...d,
    items: d.items.map((r) => ({ maker: '', lead: '', extra: [], ...r })),
  }
}
export function blank(number) {
  return {
    number,
    ...additions(),
    layout: 'offer',
    letter: letterFields(),
    showTotal: false,
    title: 'پیشنهاد مالی',
    date: today(),
    days: '7',
    currency: 'تومان',
    seller: party(),
    buyer: party(),
    items: [item()],
    discount: '0',
    mode: 'percent',
    tax: '0',
    shipping: '0',
    notes: '',
    bank: '',
    logo: '',
    stamp: '',
    color: colors[0],
    signatures: true,
    compact: false,
    sample: false,
    brand: '',
  }
}
export function example() {
  const doc = blank('1001')
  return {
    ...doc,
    sample: true,
    seller: {
      ...party(),
      name: 'فروشنده نمونه',
    },
    buyer: {
      ...party(),
      name: 'شرکت توسعه فناوری آریا',
      phone: '02144567890',
      address: 'تهران، خیابان آزادی، پلاک ۱۲۰',
    },
    items: [
      item('رولبرینگ مخروطی SKF 30212', '1', '8500000'),
      item('بلبرینگ شیار عمیق 6205', '2', '750000'),
      item('یاتاقان UCP 205', '2', '1750000'),
    ],
    tax: '10',
    discount: '5',
    notes: 'زمان تحویل سفارش ۷ روز کاری پس از تأیید پیش‌فاکتور است.',
  }
}

// Values are scaled integers. Round half up once per line, discount and tax.
export function parse(s, places = 0, optional = false) {
  let value = latin(s).trim().replace('٫', '.')
  if (optional && value === '') return 0n
  if (!/^(?:\d+|\d{1,3}(?:[,٬]\d{3})+)(?:\.\d+)?$/.test(value)) return null
  const [whole, fraction = ''] = value.replace(/[,٬]/g, '').split('.')
  if (fraction.length > places || whole.length > 18) return null
  return BigInt(whole + fraction.padEnd(places, '0'))
}
const round = (n, scale) => (n + scale / 2n) / scale
export function calculate(doc) {
  const errors = {}
  const places = precision(doc.currency)
  function read(s, key, places = 0, optional = false, max = null) {
    const n = parse(s, places, optional)
    if (n === null || (max !== null && n > max)) {
      errors[key] =
        max === 10000n
          ? 'درصد باید بین صفر و صد و حداکثر با دو رقم اعشار باشد.'
          : places
            ? key.endsWith('.qty')
              ? 'تعداد باید مثبت و حداکثر با سه رقم اعشار باشد.'
              : 'مبلغ یورو باید نامنفی و حداکثر با دو رقم اعشار باشد.'
            : 'مبلغ را به‌صورت عدد صحیح و نامنفی بنویسید.'
      return 0n
    }
    return n
  }
  let gross = 0n,
    lineOff = 0n
  const lines = doc.items.map((row, i) => {
    const qty = read(row.qty, i + '.qty', 3)
    if (!qty) errors[i + '.qty'] = 'تعداد مثبت با حداکثر سه رقم اعشار وارد کنید.'
    const price = read(row.price, i + '.price', places)
    const off = read(row.off, i + '.off', 2, true, 10000n)
    const total = round(price * qty, 1000n)
    const discount = round(total * off, 10000n)
    gross += total
    lineOff += discount
    return errors[i + '.qty'] || errors[i + '.price'] || errors[i + '.off'] ? null : total - discount
  })
  const net = gross - lineOff
  const discount =
    doc.mode === 'percent'
      ? round(net * read(doc.discount, 'discount', 2, true, 10000n), 10000n)
      : read(doc.discount, 'discount', places, true)
  if (discount > net) errors.discount = 'تخفیف از جمع اقلام بیشتر است.'
  const tax = round((net - discount) * read(doc.tax, 'tax', 2, true, 10000n), 10000n)
  const shipping = read(doc.shipping, 'shipping', places, true)
  return {
    lines,
    errors,
    gross,
    lineOff,
    discount,
    tax,
    shipping,
    total: Object.keys(errors).length ? null : net - discount + tax + shipping,
  }
}
export function validate(doc, sums = calculate(doc)) {
  const errors = {}
  for (const [key, name] of Object.entries({
    title: 'عنوان',
    number: 'شماره',
    seller: 'نام فروشنده',
    buyer: 'نام خریدار',
  })) {
    if (!(doc[key].name ?? doc[key]).trim()) errors[key] = name + ' را وارد کنید.'
  }
  if (!validDate(doc.date)) errors.date = 'تاریخ شمسی معتبر مثل ۱۴۰۵/۰۱/۱۲ وارد کنید.'
  const days = parse(doc.days)
  if (doc.layout !== 'offer' && (!days || days > 3650n))
    errors.days = 'اعتبار باید بین ۱ تا ۳۶۵۰ روز باشد.'
  doc.items.forEach((r, i) => {
    if (!r.name.trim()) errors[i + '.name'] = 'شرح کالا یا خدمت را کامل کنید.'
  })
  return { ...errors, ...sums.errors }
}

function validColumns(columns) {
  return (
    Array.isArray(columns) &&
    columns.every(
      (c) =>
        c &&
        typeof c.label === 'string' &&
        c.label.trim() &&
        c.label.length <= 60 &&
        Number.isInteger(c.slot) &&
        c.slot >= 1 &&
        c.slot <= 7 &&
        [9, 14, 21].includes(c.weight),
    )
  )
}
function validPlacement(m) {
  return (
    m &&
    Number.isInteger(m.page) &&
    m.page >= 0 &&
    m.width >= 18 &&
    m.width <= 90 &&
    ((m.x === -1 && m.y === -1) || [m.x, m.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 1))
  )
}
function validShape(value, template) {
  if (Array.isArray(template)) return Array.isArray(value)
  if (typeof template === 'object')
    return (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value).length === Object.keys(template).length &&
      Object.keys(template).every((k) =>
        k === 'items' && Array.isArray(template.items)
          ? Array.isArray(value.items) &&
            value.items.length > 0 &&
            value.items.every((r) => validShape(r, item()))
          : validShape(value[k], template[k]),
      )
    )
  return typeof value === typeof template
}
export function isDocument(raw) {
  const doc = upgrade(raw)
  return !!(
    validShape(doc, blank('')) &&
    validColumns(doc.columns) &&
    doc.items.every(
      (row) =>
        row.extra.length === doc.columns.length &&
        row.extra.every((v) => typeof v === 'string' && v.length <= 250),
    ) &&
    validPlacement(doc.marks.stamp) &&
    validPlacement(doc.marks.signature) &&
    ['invoice', 'offer'].includes(doc.layout ?? 'invoice') &&
    ['', 'prm', 'bearing'].includes(doc.brand ?? '') &&
    colors.includes(doc.color) &&
    ['percent', 'fixed'].includes(doc.mode) &&
    currencies.includes(doc.currency) &&
    [
      ['assets/prm.png', 'assets/bearing.svg'].includes(doc.logo) ? '' : doc.logo,
      doc.stamp,
      doc.signature,
    ].every((s) => !s || (s.length < 400000 && /^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(s)))
  )
}

// Conversion is allowed only if every monetary input can be represented exactly.
export function converted(doc) {
  if (doc.currency === 'یورو') return null
  const copy = structuredClone(doc)
  const toRial = doc.currency === 'تومان'
  const fields = copy.items.map((row) => [row, 'price'])
  fields.push([copy, 'shipping'])
  if (doc.mode === 'fixed') fields.push([copy, 'discount'])
  for (const [obj, key] of fields) {
    if (!obj[key].trim()) continue
    const n = parse(obj[key])
    if (n === null || (!toRial && n % 10n !== 0n)) return null
    obj[key] = String(toRial ? n * 10n : n / 10n)
    if (parse(obj[key]) === null) return null
  }
  copy.currency = toRial ? 'ریال' : 'تومان'
  return copy
}
