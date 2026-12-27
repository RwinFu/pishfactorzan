import { blank, isDocument, item, today } from './model.mjs'

const address = 'تهران، سعدی جنوبی، خیابان اکباتان، مرکز تجاری معصومی، پلاک ۶۲'
export const brands = {
  prm: {
    name: 'پرشیا رباط ماشین',
    phone: '021-33918766',
    address: address + '، طبقه اول',
    logo: 'assets/prm.png',
    color: '#087f69',
    notes:
      'اعتبار قیمت و موجودی تا پایان مهلت درج‌شده در پیش‌فاکتور است. زمان تحویل پس از تأیید سفارش اعلام می‌شود.',
  },
  bearing: {
    name: 'برینگ آنلاین',
    phone: '021-88709158',
    address,
    logo: 'assets/bearing.svg',
    color: '#163c88',
    notes:
      'اعتبار قیمت و موجودی تا پایان مهلت درج‌شده است. زمان حمل تخمینی است. مغایرت، ایراد فنی یا آسیب حمل را حداکثر تا ۴۸ ساعت پس از تحویل اعلام کنید. کالا باید استفاده‌نشده و با بسته‌بندی اصلی باشد. اقلام سفارشی و استعلامی فقط در صورت مغایرت یا خرابی قابل بازگشت‌اند.',
  },
}

const offerNotes = [
  'در صورت صدور فاکتور رسمی ریالی فروش، ارزش افزوده جداگانه لحاظ می‌گردد.',
  'اصالت و به روز بودن کالا توسط این شرکت ضمانت می‌گردد.',
  'اعتبار پیشنهاد قیمت محدود می‌باشد.',
].join('\n')
const storageKey = (id, layout) => 'factor-yar:letterhead:' + (layout === 'offer' ? 'offer:' : '') + id
const fields = [
  'seller',
  'logo',
  'stamp',
  'signature',
  'marks',
  'color',
  'bank',
  'notes',
  'days',
  'columns',
]
function extract(doc, layout = doc.layout) {
  const keys = layout === 'offer' ? [...fields, 'letter', 'title', 'signatures', 'showTotal'] : fields
  return Object.fromEntries(keys.map((k) => [k, structuredClone(doc[k])]))
}
export function saveBrand(doc) {
  if (!brands[doc.brand] || !doc.seller.name.trim()) throw Error()
  localStorage.setItem(storageKey(doc.brand, doc.layout), JSON.stringify(extract(doc)))
}
export function profile(id, layout = 'offer') {
  const b = brands[id],
    d = blank('')
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(id, layout)))
    if (
      saved &&
      ['seller', 'logo', 'stamp', 'color', 'bank', 'notes', 'days'].every((k) =>
        Object.hasOwn(saved, k),
      ) &&
      Array.isArray(saved.columns ?? []) &&
      isDocument({ ...d, ...saved, items: [{ ...item(), extra: (saved.columns ?? []).map(() => '') }] })
    )
      return extract({ ...d, ...saved }, layout)
  } catch {
    /* Built-ins work even with browser storage disabled. */
  }
  return {
    ...extract(d, layout),
    ...(layout === 'offer'
      ? {
          letter: {
            ...d.letter,
            website: id === 'prm' ? 'www.persiarobot.com' : 'www.bearingonline.ir',
            fax: id === 'prm' ? '021-88708688' : '',
          },
        }
      : {}),
    seller: {
      ...d.seller,
      name: b.name,
      phone: b.phone,
      address:
        layout === 'offer' && id === 'prm'
          ? 'تهران، خیابان اکباتان، مجتمع تجاری معصومی، واحد ۶۲'
          : b.address,
      postal: layout === 'offer' && id === 'prm' ? '1143748831' : '',
      email: 'info@persiarobot.com',
    },
    logo: b.logo,
    color: layout === 'offer' && id === 'prm' ? '#009b9b' : b.color,
    notes: layout === 'offer' ? offerNotes : b.notes,
  }
}
export function applyBrand(doc, id, newDocument = false) {
  const { columns, ...settings } = profile(id, doc.layout)
  Object.assign(doc, settings, { brand: id })
  // Switching seller on an existing document must never replace filled columns.
  if (newDocument) {
    doc.columns = columns
    for (const row of doc.items) row.extra = columns.map(() => '')
  }
}

// Keep generated HTML self-contained while using identical backup keys on the web.
export function logoUrl(value) {
  const url = { 'assets/prm.png': 'embedded/prm.png', 'assets/bearing.svg': 'embedded/bearing.svg' }[
    value
  ]
  return url?.startsWith('data:') ? url : value
}

export function letterNumber(serial) {
  return today().slice(1, 4) + '/پ/' + serial
}
export function demo() {
  const doc = blank(letterNumber('1001'))
  applyBrand(doc, 'prm')
  doc.buyer.name = 'شرکت نمونه'
  doc.currency = 'یورو'
  doc.items = [
    { ...item('22218 E', '2', '1250'), maker: 'FAG', lead: '۲ ماه' },
    { ...item('NU 320 ECM', '2', '1450'), maker: 'SKF', lead: '۶ ماه' },
  ]
  doc.letter.signer = 'واحد فروش'
  doc.sample = true
  return doc
}
