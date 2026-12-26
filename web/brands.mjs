import { blank, isDocument } from './model.mjs'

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

const storageKey = (id) => 'factor-yar:letterhead:' + id
const fields = ['seller', 'logo', 'stamp', 'color', 'bank', 'notes', 'days']
function extract(doc) {
  return Object.fromEntries(fields.map((k) => [k, structuredClone(doc[k])]))
}
export function saveBrand(doc) {
  if (!brands[doc.brand] || !doc.seller.name.trim()) throw Error()
  localStorage.setItem(storageKey(doc.brand), JSON.stringify(extract(doc)))
}
export function profile(id) {
  const b = brands[id],
    d = blank('')
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(id)))
    if (saved && fields.every((k) => Object.hasOwn(saved, k)) && isDocument({ ...d, ...saved }))
      return extract(saved)
  } catch {
    /* Built-ins work even with browser storage disabled. */
  }
  return {
    ...extract(d),
    seller: {
      ...d.seller,
      name: b.name,
      phone: b.phone,
      address: b.address,
      email: 'info@persiarobot.com',
    },
    logo: b.logo,
    color: b.color,
    notes: b.notes,
  }
}
export function applyBrand(doc, id) {
  Object.assign(doc, profile(id), { brand: id })
}

// Keep generated HTML self-contained while using identical backup keys on the web.
export function logoUrl(value) {
  const url = { 'assets/prm.png': 'embedded/prm.png', 'assets/bearing.svg': 'embedded/bearing.svg' }[
    value
  ]
  return url?.startsWith('data:') ? url : value
}
