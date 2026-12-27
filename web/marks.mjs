import { icon } from './ui.mjs'

export const markNames = { stamp: 'مهر', signature: 'امضا' }

// The stored point is the centre on the physical sheet, independent of screen zoom.
function position(el, x, y) {
  const limit = (v, edge) => Math.max(edge, Math.min(1 - edge, v))
  const box = el.getBoundingClientRect(),
    page = el.parentElement.getBoundingClientRect()
  x = limit(x, box.width / (2 * page.width))
  y = limit(y, box.height / (2 * page.height))
  el.style.left = x * 100 + '%'
  el.style.top = y * 100 + '%'
  return { x, y }
}
export function renderMarks(paper, doc) {
  const space = paper.querySelector('.stamp-space')
  if (!space) return
  const rect = space.getBoundingClientRect(),
    last = paper.lastElementChild.getBoundingClientRect()
  if (!last.width) return
  const centerX = (rect.left + rect.width / 2 - last.left) / last.width
  const centerY = (rect.top + rect.height / 2 - last.top) / last.height
  for (const [kind, name] of Object.entries(markNames)) {
    const mark = doc.marks[kind],
      image = doc[kind]
    const page = paper.children[mark.page - 1] ?? paper.lastElementChild
    const el = document.createElement('button')
    el.type = 'button'
    el.className = 'paper-mark'
    el.dataset.mark = kind
    el.title = name + ' • برای جابه‌جایی بکشید، برای تنظیمات کلیک کنید'
    el.setAttribute('aria-label', el.title)
    if (image) {
      const img = document.createElement('img')
      img.src = image
      img.alt = name
      img.draggable = false
      el.style.width = mark.width + 'mm'
      el.style.height = mark.width * 0.6 + 'mm'
      el.append(img)
    } else {
      el.classList.add('empty-mark')
      el.innerHTML = icon('plus') + name
    }
    page.append(el)
    let { x, y } = mark
    if (x === -1) {
      x = centerX
      y = centerY
      if (!doc.stamp && !doc.signature) x += (kind === 'stamp' ? 17 : -17) / 210
      else if (doc.stamp && doc.signature) {
        const left = Math.max(
          6,
          centerX * 210 - (doc.marks.signature.width + doc.marks.stamp.width + 4) / 2,
        )
        x =
          (kind === 'stamp'
            ? left + doc.marks.signature.width + 4 + doc.marks.stamp.width / 2
            : left + doc.marks.signature.width / 2) / 210
      } else if (!image) {
        const other = kind === 'stamp' ? 'signature' : 'stamp'
        x += (doc.marks[other].width / 2 + 17) / 210
      }
    }
    position(el, x, y)
  }
}

export function enableDragging(main, open, save) {
  let drag
  main.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.paper-mark')
    if (!el || drag || e.button !== 0 || !e.isPrimary) return
    const rect = el.getBoundingClientRect()
    drag = {
      el,
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      dx: rect.left + rect.width / 2 - e.clientX,
      dy: rect.top + rect.height / 2 - e.clientY,
      old: el.style.cssText,
    }
    el.setPointerCapture(e.pointerId)
  })
  function move(e) {
    if (drag?.id !== e.pointerId || !drag.el.isConnected) return
    if (!drag.point && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return
    const { el, dx, dy } = drag
    el.classList.add('moving')
    const page = el.parentElement.getBoundingClientRect()
    drag.point = position(
      el,
      (e.clientX + dx - page.left) / page.width,
      (e.clientY + dy - page.top) / page.height,
    )
  }
  main.addEventListener('pointermove', move)
  main.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return
    move(e)
    const { el, point } = drag
    drag = null
    if (!el.isConnected) return
    el.classList.remove('moving')
    if (point) save(el.dataset.mark, point)
    else open(el.dataset.mark)
  })
  function cancel(e) {
    if (drag?.id !== e.pointerId) return
    drag.el.style.cssText = drag.old
    drag.el.classList.remove('moving')
    drag = null
  }
  main.addEventListener('pointercancel', cancel)
  document.addEventListener('lostpointercapture', cancel)
  // Touch browsers may suppress the click after a captured pointer gesture.
  // Reserve synthetic clicks for keyboard and assistive technology activation.
  main.addEventListener('click', (e) => {
    const el = e.target.closest('.paper-mark')
    if (el && e.detail === 0) open(el.dataset.mark)
  })
  main.addEventListener('keydown', (e) => {
    const el = e.target.closest('.paper-mark')
    if (!el || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    const step = e.shiftKey ? 5 : 1
    const x =
      parseFloat(el.style.left) / 100 +
      (step * (Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'))) / 210
    const y =
      parseFloat(el.style.top) / 100 +
      (step * (Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp'))) / 297
    save(el.dataset.mark, position(el, x, y))
    main.querySelector('[data-mark="' + el.dataset.mark + '"]').focus({ preventScroll: true })
  })
}
