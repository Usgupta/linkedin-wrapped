const fs = require('node:fs')
const path = require('node:path')
const read = require('read-excel-file/node')

const clean = (v) =>
  String(v ?? '')
    .trim()
    .toLowerCase()
function dateKey(value) {
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  const text = String(value).trim()
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text)
  const key = us
    ? [us[3], us[1].padStart(2, '0'), us[2].padStart(2, '0')].join('-')
    : text
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(key) ||
    !Number.isFinite(Date.parse(key)) ||
    new Date(key).toISOString().slice(0, 10) !== key
  )
    throw Error('Expected a calendar date in M/D/YYYY or YYYY-MM-DD format.')
  return key
}
function count(value, field) {
  const raw = String(value).trim()
  const n = Number(raw.replaceAll(',', ''))
  if (
    !/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw) ||
    !Number.isSafeInteger(n)
  )
    throw Error('Missing or invalid integer for ' + field)
  return n
}

function daily(rows, fields, year) {
  const start = rows.findIndex((row) =>
    fields.every((field) => row.map(clean).includes(field)),
  )
  if (start < 0) throw Error('Missing daily columns for ' + fields.join(', '))
  const columns = fields.map((field) => rows[start].map(clean).indexOf(field))
  const days = new Map()
  for (const row of rows.slice(start + 1)) {
    if (row.every((v) => !clean(v))) continue
    const key = dateKey(row[columns[0]])
    if (!key.startsWith(year + '-')) continue
    if (days.has(key)) throw Error('Duplicate daily row on ' + key)
    days.set(
      key,
      columns
        .slice(1)
        .map((i, j) => count(row[i], fields[j + 1] + ' on ' + key)),
    )
  }
  return days
}

// TOP POSTS can contain two adjacent rankings and posts published in other years.
function links(rows, from, to) {
  const posts = new Map()
  for (const [index, row] of rows.entries()) {
    for (const [i, header] of row.entries()) {
      if (
        clean(header) !== 'post url' ||
        clean(row[i + 1]) !== 'post publish date'
      )
        continue
      for (const values of rows.slice(index + 1)) {
        if (!values[i] || !values[i + 1]) continue
        try {
          const date = dateKey(values[i + 1])
          const url = new URL(values[i])
          if (
            date < from ||
            date > to ||
            !['https://www.linkedin.com', 'https://linkedin.com'].includes(
              url.origin,
            ) ||
            !/^\/(feed\/update\/|posts\/)/.test(url.pathname)
          )
            continue
          posts.set(
            'https://www.linkedin.com' + url.pathname.replace(/\/$/, ''),
            date,
          )
        } catch {
          /* Ignore malformed optional references. */
        }
      }
    }
  }
  return [...posts]
    .map(([url, date]) => ({ date, url }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

function extract(sheets, year) {
  if (!/^\d{4}$/.test(String(year))) throw Error('Specify a four-digit year.')
  const sheet = (name) =>
    sheets.find((s) => clean(s.sheet) === name)?.data ?? []
  const engagement = daily(
    sheet('engagement'),
    ['date', 'impressions', 'engagements'],
    year,
  )
  const followers = daily(sheet('followers'), ['date', 'new followers'], year)
  const dates = [...new Set([...engagement.keys(), ...followers.keys()])].sort()
  if (!dates.length) throw Error('No analytics found for ' + year)
  const from = dates[0],
    to = dates.at(-1)
  const months = Array(12).fill(null)
  for (let t = Date.parse(from); t <= Date.parse(to); t += 86400000) {
    const day = new Date(t),
      key = dateKey(day)
    if (!engagement.has(key) || !followers.has(key))
      throw Error('Incomplete daily records on ' + key + '. Check both sheets.')
    const month = (months[day.getUTCMonth()] ??= [0, 0, 0])
    const values = [...engagement.get(key), ...followers.get(key)]
    values.forEach((n, i) => (month[i] += n))
  }
  const stats = { year: Number(year), from, to, months }
  const posts = links(
    [...sheet('top posts'), ...sheet('most recent posts')],
    from,
    to,
  )
  return { stats, posts }
}

async function main([file, year, dir]) {
  if (!file || !year || !dir)
    throw Error('Usage: node scripts/extract.cjs export.xlsx YEAR PRIVATE_DIR')
  const { stats, posts } = extract(await read(file), year)
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  for (const [name, data] of Object.entries({ stats, posts })) {
    fs.writeFileSync(
      path.join(dir, name + '.json'),
      JSON.stringify(data, null, 2) + '\n',
      { mode: 0o600 },
    )
  }
  console.log(
    stats.from +
      ' through ' +
      stats.to +
      ', ' +
      posts.length +
      ' unique post references. No links were opened.',
  )
  if (stats.from !== year + '-01-01' || stats.to !== year + '-12-31')
    console.warn('Partial year. Use the actual date range in the caption.')
}

module.exports = { extract, dateKey }
if (require.main === module)
  main(process.argv.slice(2)).catch((err) => {
    console.error(err.message)
    process.exitCode = 1
  })
