import { fa, latin, money, colors, calculate, parse } from './model.mjs'
export const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export const icon = (name) =>
  `<svg class="icon" aria-hidden="true"><use href="assets/icons.svg#${name}"/></svg>`
export function btn(action, symbol, label, cls = '', attrs = '') {
  return `<button type="button" class="${cls}" data-action="${action}" title="${esc(label)}" aria-label="${esc(label)}" ${attrs}>${symbol ? icon(symbol) : ''}${cls.includes('square') ? '' : `<span>${esc(label)}</span>`}</button>`
}
export const input = (key, value, label, attrs = '') =>
  `<input data-key="${key}" aria-label="${label}" value="${esc(value)}" placeholder="${label}" ${attrs}>`
const numeric = (key, value, label, type = 'money') => {
  const amount = type === 'money' ? parse(value) : null
  return input(
    key,
    amount === null ? fa(value) : money(amount),
    label,
    `dir="ltr" data-num="${type}" inputmode="${type === 'decimal' ? 'decimal' : 'numeric'}" maxlength="28"`,
  )
}
const select = (key, val, label, options) =>
  `<select aria-label="${label}" data-key="${key}">${options.map(([k, v]) => `<option value="${k}" ${k === val ? 'selected' : ''}>${v}</option>`).join('')}</select>`
const heading = (symbol, title, extra = '') =>
  `<div class="section-title">${icon(symbol)}<h2>${title}</h2>${extra}</div>`
export const header = `<div class="container bar">
  <div class="brand"><img src="assets/mark.svg" alt="">فاکتوریار</div>
  <nav>${btn('editor', 'file-text', 'ویرایشگر', 'active')}${btn('archive', 'archive', 'بایگانی')}${btn('backup', 'hard-drive', 'پشتیبان‌گیری')}</nav>
  <div class="actions push">${btn('help', 'circle-help', 'راهنما', 'square')}<i class="divider"></i>${btn('new', 'plus', 'پیش‌فاکتور جدید', 'primary')}</div>
</div>`

export function editor(d) {
  function party(key, title, symbol) {
    const p = d[key]
    return `<button class="party" data-action="${key}" aria-label="ویرایش ${title}">
      <span class="party-label">${icon(symbol)}${title}<span class="push">${icon('pencil')}</span></span>
      <strong>${esc(p.name || 'افزودن ' + title)}</strong>
      <small>${esc([fa(p.phone), p.address].filter(Boolean).join('  ·  ') || 'تلفن، نشانی و اطلاعات بیشتر')}</small></button>`
  }
  const unit = d.currency
  return `<div class="container">
    <div class="toolbar">
      <div class="title"><h1>ویرایش پیش‌فاکتور</h1>${d.sample ? '<span class="tag">نمونه</span>' : ''}<span id="status" role="status"></span></div>
      <div class="actions">
      ${btn('undo', 'undo-2', 'برگشت', 'square outline')}${btn('redo', 'redo-2', 'انجام دوباره', 'square outline')}
      <i class="divider"></i>${btn('preview', 'eye', 'پیش‌نمایش', 'outline')}${btn('print', 'printer', 'چاپ و PDF', 'primary')}</div>
    </div>
    <div id="warning" role="alert"></div>
    <div class="workspace">
      <div class="column">
        <section class="card info">
          <div class="between">${heading('file-text', 'اطلاعات پیش‌فاکتور')}
            <label class="currency">واحد پول ${select('currency', unit, 'واحد پول', [
              ['تومان', 'تومان'],
              ['ریال', 'ریال'],
            ])}</label>
          </div>
          <div class="fields">
            <label>شماره پیش‌فاکتور<span>${icon('hash')}${input('number', fa(d.number), 'شماره پیش‌فاکتور', 'maxlength="45"')}</span></label>
            <label>تاریخ صدور<span>${icon('calendar-days')}${input('date', fa(d.date), 'تاریخ صدور', 'dir="ltr" data-num="date" maxlength="10"')}</span></label>
            <label>مدت اعتبار<span>${icon('clock-3')}${numeric('days', d.days, 'مدت اعتبار', 'integer')}<em>روز</em></span></label>
          </div>
          <div class="parties">${party('seller', 'فروشنده', 'building-2')}${party('buyer', 'خریدار', 'user-round')}</div>
        </section>
        <section class="card products">
          <div class="between">${heading('package', 'کالا و خدمات', `<span class="count">${fa(d.items.length)}</span>`)}
          ${btn('add', 'plus', 'افزودن ردیف', 'light')}</div>
          <div class="row labels"><span>ردیف</span><span>شرح کالا یا خدمت</span><span>تعداد</span><span>واحد</span><span>قیمت واحد</span><span>تخفیف ٪</span><span>مبلغ کل</span></div>
          ${d.items
            .map(
              (r, i) => `<div class="row product" data-row="${i}">
            <span class="index">${fa(i + 1)}</span>
            <label data-label="شرح کالا یا خدمت">${input(i + '.name', r.name, 'شرح کالا یا خدمت', 'maxlength="250"')}</label>
            <label data-label="تعداد">${numeric(i + '.qty', r.qty, 'تعداد', 'decimal')}</label>
            <label data-label="واحد">${input(i + '.unit', r.unit, 'واحد', 'list="units" maxlength="25"')}</label>
            <label data-label="قیمت واحد">${numeric(i + '.price', r.price, 'قیمت واحد')}</label>
            <label data-label="تخفیف ٪">${numeric(i + '.off', r.off, 'درصد تخفیف', 'decimal')}</label>
            <b class="amount" id="line${i}"></b>
            <div class="row-actions">${btn('row', 'ellipsis-vertical', 'عملیات ردیف ' + fa(i + 1), 'square')}${btn('remove', 'trash-2', 'حذف ردیف ' + fa(i + 1), 'square danger')}</div>
          </div>`,
            )
            .join('')}
          <datalist id="units">${['عدد', 'دستگاه', 'بسته', 'متر', 'ساعت', 'کیلوگرم', 'پروژه', 'خدمت'].map((u) => `<option>${u}</option>`).join('')}</datalist>
        </section>
        <section class="card notes">${heading('sticky-note', 'توضیحات و شرایط')}
          <textarea data-key="notes" aria-label="توضیحات" maxlength="4000" placeholder="شرایط پرداخت و تحویل، توضیحات تکمیلی…">${esc(d.notes)}</textarea>
          <label>اطلاعات پرداخت<textarea data-key="bank" aria-label="اطلاعات پرداخت" placeholder="شماره حساب یا شبا و نام صاحب حساب" maxlength="800">${esc(d.bank)}</textarea></label>
        </section>
      </div>
      <aside class="column">
        <section class="card summary">
          ${heading('calculator', 'خلاصه مالی')}
          <div class="between"><span>جمع اقلام</span><b id="gross"></b></div>
          <div class="between" id="line-discount"><span>تخفیف ردیف‌ها</span><b id="lineOff"></b></div>
          <label class="between">تخفیف کل<span class="combo">${numeric('discount', d.discount, 'تخفیف کل', d.mode === 'percent' ? 'decimal' : 'money')}${select(
            'mode',
            d.mode,
            'نوع تخفیف',
            [
              ['percent', '٪'],
              ['fixed', unit],
            ],
          )}</span></label>
          <label class="between">مالیات<span class="combo">${numeric('tax', d.tax, 'مالیات', 'decimal')}<em>٪</em></span></label>
          <label class="between">هزینه ارسال<span class="combo">${numeric('shipping', d.shipping, 'هزینه ارسال')}<em>${unit}</em></span></label>
          <div class="breakdown"><div class="between"><span>مبلغ تخفیف کل</span><b id="discount"></b></div><div class="between"><span>مبلغ مالیات</span><b id="tax"></b></div></div>
          <div class="payable"><span>مبلغ قابل پرداخت</span><div><strong id="total"></strong> ${unit}</div></div>
        </section>
        <section class="card customize">
          ${heading('palette', 'شخصی‌سازی')}
          <label>عنوان سند ${input('title', d.title, 'عنوان سند', 'maxlength="60"')}</label>
          <div class="between swatches">رنگ قالب<div>${colors.map((c, i) => `<button aria-label="${['سبز', 'آبی', 'بنفش', 'صورتی', 'نارنجی', 'سرمه‌ای'][i]}" data-action="color" data-color="${c}" style="--swatch:${c}" aria-pressed="${c === d.color}">${c === d.color ? icon('check') : ''}</button>`).join('')}</div></div>
          <div class="images">${['logo', 'stamp'].map((key, i) => `<button data-action="${key}">${d[key] ? `<img src="${d[key]}" alt="">` : icon(i ? 'signature' : 'image-plus')}${i ? 'مهر و امضا' : 'افزودن لوگو'}</button>`).join('')}</div>
          <label class="between">جای امضای طرفین<input type="checkbox" data-key="signatures" ${d.signatures ? 'checked' : ''}></label>
          <label class="between">چاپ فشرده<input type="checkbox" data-key="compact" ${d.compact ? 'checked' : ''}></label>
        </section>
      </aside>
    </div>
    <footer>${icon('hard-drive')} ذخیره روی همین مرورگر ${btn('backup', null, 'دریافت پشتیبان')}</footer>
  </div>`
}

export function printView(d) {
  const sums = calculate(d)
  const contact = (p, title) =>
    `<div><h3>${title}</h3><strong>${esc(p.name)}</strong>${[
      ['تلفن', p.phone],
      ['شناسه', p.id],
      ['نشانی', p.address],
      ['کد پستی', p.postal],
      ['ایمیل', p.email],
    ]
      .filter(([, v]) => v)
      .map(([k, v]) => `<div>${k}‌<span> ‌ | ‌ </span><bdi>${esc(v)}</bdi></div>`)
      .join('')}</div>`
  return `<article class="sheet ${d.compact ? 'compact' : ''}" style="--ink:${d.color}">
    <div class="between letterhead"><div>${d.logo ? `<img src="${d.logo}" alt="لوگو">` : ''}<h1>${esc(d.title)}</h1></div>
    <div>شماره ‌ ${esc(fa(d.number))}<br>تاریخ صدور ‌ <bdi dir="ltr">${esc(fa(d.date))}</bdi><br>اعتبار ‌ ${esc(fa(d.days))} روز</div></div>
    <div class="contacts">${contact(d.seller, 'فروشنده')}${contact(d.buyer, 'خریدار')}</div>
    <div>مبالغ به ${d.currency}</div>
    <table><thead><tr><th>ردیف</th><th>شرح کالا یا خدمت</th><th>تعداد</th><th>واحد</th><th>قیمت واحد</th><th>تخفیف ٪</th><th>مبلغ کل</th></tr></thead>
    <tbody>${d.items.map((r, i) => `<tr><td>${fa(i + 1)}</td><td>${esc(r.name)}</td><td>${esc(fa(r.qty))}</td><td>${esc(r.unit)}</td><td>${money(parse(r.price))}</td><td>${esc(fa(r.off || 0))}</td><td>${money(sums.lines[i])}</td></tr>`).join('')}</tbody></table>
    <div class="totals">${[
      ['جمع اقلام', sums.gross],
      ['تخفیف ردیف‌ها', sums.lineOff],
      ['تخفیف کل' + (d.mode === 'percent' ? ` (${fa(d.discount)}٪)` : ''), sums.discount],
      ['مالیات (' + fa(d.tax) + '٪)', sums.tax],
      ['هزینه ارسال', sums.shipping],
      ['قابل پرداخت', sums.total],
    ]
      .filter(([, v], i) => v || !i || i === 5)
      .map(([k, n]) => `<div class="between">${esc(k)}<b>${money(n)} ${d.currency}</b></div>`)
      .join('')}</div>
    ${d.notes ? `<h3>توضیحات و شرایط</h3><p>${esc(d.notes)}</p>` : ''}${d.bank ? `<h3>اطلاعات پرداخت</h3><p>${esc(d.bank)}</p>` : ''}
    ${d.signatures || d.stamp ? `<div class="sign"><div>${d.signatures ? 'امضای فروشنده' : ''}${d.stamp ? `<img src="${d.stamp}" alt="مهر">` : ''}</div>${d.signatures ? 'امضای خریدار' : ''}</div>` : ''}
  </article>`
}
