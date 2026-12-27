// Slots count the built-in columns from the right. Values travel with their item.
export function baseLabels(layout) {
  return layout === 'offer'
    ? ['ردیف', 'شرح کالا', 'تعداد', 'برند تجاری', 'زمان تحویل', 'قیمت واحد', 'قیمت کل']
    : ['ردیف', 'شرح کالا یا خدمت', 'تعداد', 'واحد', 'قیمت واحد', 'تخفیف', 'مبلغ کل']
}

export function setColumn(doc, index, column) {
  if (index === doc.columns.length) {
    doc.columns.push(column)
    for (const row of doc.items) row.extra.push('')
  } else doc.columns[index] = column
}
export function removeColumn(doc, index) {
  doc.columns.splice(index, 1)
  for (const row of doc.items) row.extra.splice(index, 1)
}
export function orderedColumns(doc) {
  const widths =
    doc.layout === 'offer' ? [7.5, 24.5, 8.3, 13.6, 12.3, 16.3, 17.5] : [7, 29, 10, 10, 17, 10, 17]
  const order = []
  widths.forEach((weight, i) => {
    order.push({ base: i, weight })
    doc.columns.forEach((field, custom) => {
      if (field.slot === i + 1) order.push({ custom, weight: field.weight })
    })
  })
  return order
}
