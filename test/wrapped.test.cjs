const test = require('node:test')
const assert = require('node:assert/strict')
const { extract, dateKey } = require('../scripts/extract.cjs')
const { draw, render, validate } = require('../scripts/render.cjs')
const stats = require('../examples/stats.json')
const report = require('../examples/report.json')

function book() {
  const post = 'https://www.linkedin.com/posts/fictional-demo'
  return [
    {
      sheet: 'ENGAGEMENT',
      data: [
        ['Date', 'Impressions', 'Engagements'],
        ['2/28/2024', '1,204', '12'],
        [new Date('2024-02-29T00:00:00Z'), 0, '-2'],
        ['3/1/2024', 70, 4],
      ],
    },
    {
      sheet: 'FOLLOWERS',
      data: [
        ['Total followers', 999],
        [],
        ['Date', 'New followers'],
        ['2/28/2024', 0],
        ['2/29/2024', 1],
        ['3/1/2024', 3],
      ],
    },
    {
      sheet: 'TOP POSTS',
      data: [
        [
          'Post URL',
          'Post Publish Date',
          null,
          'Post URL',
          'Post Publish Date',
        ],
        [post + '?source=demo', '2/28/2024', null, post + '-2', '3/1/2024'],
        [post, '2/28/2024', null, post + '-old', '2/28/2023'],
        ['https://www.linkedin.com.example.org/posts/fake', '2/29/2024'],
      ],
    },
  ]
}
test('sum across a leap day, keep corrections and deduplicate in-period references', () => {
  const { stats, posts } = extract(book(), 2024)
  assert.deepEqual(stats.months.slice(0, 4), [
    null,
    [1204, 10, 1],
    [70, 4, 3],
    null,
  ])
  assert.equal(stats.from, '2024-02-28')
  assert.equal(stats.to, '2024-03-01')
  assert.deepEqual(
    posts.map((p) => p.url),
    [
      'https://www.linkedin.com/posts/fictional-demo',
      'https://www.linkedin.com/posts/fictional-demo-2',
    ],
  )
  const rows = report.rows.map((row) => ({ ...row, month: 'FEB' }))
  const svg = draw(stats, { ...report, rows })
  assert.match(svg, />FEB 28</)
  assert.match(svg, />MAR 1</)
  assert.match(svg, />2025 HOMEWORK</)
})
test('reject missing, duplicate, malformed or out-of-year daily records', () => {
  let sheets = book()
  sheets[1].data.splice(4, 1)
  assert.throws(() => extract(sheets, 2024), /Incomplete daily/)
  sheets[0].data.splice(2, 1)
  assert.throws(() => extract(sheets, 2024), /Incomplete daily/)
  sheets = book()
  sheets[0].data.push(sheets[0].data[1])
  assert.throws(() => extract(sheets, 2024), /Duplicate/)
  assert.throws(() => extract(book(), 2025), /No analytics/)
  sheets = book()
  sheets[0].data[1][1] = null
  assert.throws(() => extract(sheets, 2024), /invalid integer/)
  assert.throws(() => dateKey('2/29/2025'), /calendar/)
})
test('calculate all three totals and render a 4:5 PNG', () => {
  assert.deepEqual(validate(stats, report).totals, [183300, 4350, 1197])
  const svg = draw(stats, report)
  assert.match(svg, />183,300</)
  assert.match(svg, />\+1,197</)
  const png = render(svg, 1080)
  assert.equal(png.readUInt32BE(16), 1080)
  assert.equal(png.readUInt32BE(20), 1350)
})
test('handle zeros, signed values, wide totals and XML punctuation', () => {
  const months = stats.months.map((_, i) => [i === 6 ? 12345678 : 0, -i, 0])
  const r = structuredClone(report)
  r.rows[0].evidence = ['Tea & biscuits < lunch']
  const svg = draw({ ...stats, months }, r)
  assert.match(svg, /Tea &amp; biscuits &lt; lunch/)
  assert.doesNotMatch(svg, /NaN|Infinity|undefined/)
  assert.match(svg, />12,345,678</)
})
test('stop on missing months, excess copy or invented grades', () => {
  assert.throws(
    () => validate({ ...stats, months: stats.months.slice(1) }, report),
    /twelve/,
  )
  assert.throws(
    () => draw(stats, { ...report, punchline: 'W'.repeat(80) }),
    /Shorten/,
  )
  const r = structuredClone(report)
  r.rows[0].grade = 'Z'
  assert.throws(() => draw(stats, r), /grade/)
})
