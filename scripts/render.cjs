const fs = require('node:fs')
const path = require('node:path')
const { Resvg } = require('@resvg/resvg-js')
const { PNG } = require('pngjs')
const { dateKey } = require('./extract.cjs')
const fontDir = path.join(__dirname, '../assets/fonts')
const font = {
  fontFiles: fs
    .readdirSync(fontDir)
    .filter((f) => f.endsWith('.ttf'))
    .map((f) => path.join(fontDir, f)),
  loadSystemFonts: false,
}
const labels = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')
const xml = (t) =>
  String(t)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
function validate(stats, report) {
  const { year, months, from = year + '-01-01', to = year + '-12-31' } = stats
  if (
    !Number.isInteger(year) ||
    year < 1000 ||
    year > 9998 ||
    ![from, to].every((d) => dateKey(d).startsWith(year + '-')) ||
    from > to
  )
    throw Error('Check year, from and to dates.')
  const first = new Date(from).getUTCMonth(),
    last = new Date(to).getUTCMonth()
  if (!Array.isArray(months) || months.length !== 12)
    throw Error('Provide twelve monthly entries, January first.')
  const totals = [0, 0, 0]
  months.forEach((row, i) => {
    if (i < first || i > last) {
      if (row !== null)
        throw Error('Use null for months outside the date range.')
      return
    }
    if (
      !Array.isArray(row) ||
      row.length !== 3 ||
      !row.every(Number.isSafeInteger)
    )
      throw Error('Expected three integer counts for ' + labels[i])
    row.forEach((n, k) => (totals[k] += n))
  })
  if (!totals.every(Number.isSafeInteger)) throw Error('Invalid totals.')
  if (!Array.isArray(report.rows) || report.rows.length !== 5)
    throw Error('Provide five report rows.')
  function field(t, name) {
    if (
      typeof t !== 'string' ||
      !t.trim() ||
      t.length > 120 ||
      /[^\x20-\x7e\u00a0-\u00ff\u2010-\u2027]/u.test(t)
    )
      throw Error(
        'Use a short, nonempty line of Latin text without emoji for ' + name,
      )
  }
  for (const { month, subject, evidence, grade } of report.rows) {
    const m = labels.indexOf(month)
    if (m < first || m > last)
      throw Error(
        'Use a three-letter uppercase month within the reporting period.',
      )
    if (!/^(?:[ABCD][+-]?|F)$/.test(grade))
      throw Error('Use a grade from A+ to D-, or F.')
    field(subject, 'subject')
    if (!Array.isArray(evidence) || ![1, 2].includes(evidence.length))
      throw Error('Provide one or two evidence lines.')
    evidence.forEach((t) => field(t, subject))
  }
  field(report.homework, 'homework')
  field(report.punchline, 'punchline')
  if (typeof report.caption !== 'string' || !report.caption.trim())
    throw Error('Provide a caption.')
  return { totals, first, last, from, to }
}
function photo(file) {
  if (!file) return null
  const data = fs.readFileSync(file)
  const mime = data
    .subarray(0, 8)
    .equals(Buffer.from('89504e470d0a1a0a', 'hex'))
    ? 'png'
    : data[0] === 255 && data[1] === 216
      ? 'jpeg'
      : null
  if (!mime) throw Error('Use a JPEG or PNG portrait.')
  return 'data:image/' + mime + ';base64,' + data.toString('base64')
}
function draw(d, report, img) {
  const { totals, first, last, from, to } = validate(d, report)
  const [ink, teal, red, rule, warm, back, grid, slate, marker, tab, colors] = [
    '#192747',
    '#294da3',
    '#bf3635',
    '#bbc6d8',
    '#fffdf6',
    '#bed2f1',
    '#819bce',
    '#435b82',
    '#ffe487',
    '#e7edfa',
    [
      ['#d8e6ff', '#27519c'],
      ['#fce1cf', '#a64b27'],
      ['#d1ede3', '#176253'],
    ],
  ]
  const hand = 'Caveat',
    mono = 'IBM Plex Mono SemiBold',
    head = 'Archivo Black'
  let s = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1080" height="1350" viewBox="0 0 1080 1350">
<defs><pattern id="grid" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M26 0H0V26" stroke="${grid}" stroke-width="1.4" opacity=".37" fill="none"/></pattern>
<pattern id="tape" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="16" height="16" fill="#f7cd57"/><rect width="7" height="16" fill="#ffde86"/></pattern></defs>`
  const rect = (x, y, w, h, r, c, a = '') =>
    (s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" ${a}/>`)
  const line = (p, c = rule, w = 1.7, fill = 'none', a = '') =>
    (s += `<path d="${p}" fill="${fill}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${a}/>`)
  const txt = (
    x,
    y,
    t,
    size,
    w = 600,
    c = ink,
    ls = -0.6,
    font = 'Inter',
    a = 'start',
    rot = 0,
  ) =>
    (s += `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="${w}" letter-spacing="${ls}" fill="${c}" text-anchor="${a}" transform="rotate(${rot} ${x} ${y})">${xml(t)}</text>`)
  const stamp = (x, y, t, sz = 20, c = teal, a = 'start') =>
    txt(x, y, t, sz, 600, c, 0.9, mono, a)
  const pen = (x, y, t, sz = 42, c = red, rot = -4, a = 'start') =>
    txt(x, y, t, sz, 700, c, 0, hand, a, rot)
  const circle = (x, y, r, c, st = 'none', w = 1) =>
    (s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${st}" stroke-width="${w}"/>`)
  const group = (t) => (s += '<g transform="' + t + '">'),
    end = () => (s += '</g>')
  const star = (x, y, r) => {
    group(`translate(${x} ${y}) rotate(-12) scale(${r})`)
    line(
      'M0 -30L9 -9L31 -8L14 7L19 30L0 17L-20 30L-15 7L-31 -8L-9 -9Z',
      '#aa6a1e',
      2.5,
      marker,
    )
    line('M-7 -1v5 M6 -1v5 M-6 9q6 6 12 -1', ink, 2.6)
    end()
  }
  // Measure with the same embedded fonts as the export. Fail instead of clipping a punchline.
  function fit(t, size, weight, spacing, family, max, min) {
    const probe =
      '<svg xmlns="http://www.w3.org/2000/svg" width="5000" height="200"><text x="10" y="100" font-family="' +
      family +
      '" font-size="' +
      size +
      '" font-weight="' +
      weight +
      '" letter-spacing="' +
      spacing +
      '">' +
      xml(t) +
      '</text></svg>'
    const width = new Resvg(probe, { font }).innerBBox()?.width
    if (!width || width > (max * size) / min)
      throw Error('Shorten or rephrase this line: ' + t)
    return Math.min(size, ((max - 3) * size) / width)
  }
  rect(0, 0, 1080, 1350, 0, back)
  rect(0, 0, 1080, 1350, 0, 'url(#grid)')
  for (let i = 9; i > 0; i--)
    rect(
      32 - i,
      31 - i,
      1022 + i * 2,
      1298 + i * 2,
      9 + i,
      ink,
      'opacity=".022"',
    )
  rect(26, 20, 1026, 1306, 9, warm, 'stroke="#000000" stroke-opacity=".12"')
  for (let y of [172, 675, 1178]) {
    circle(46, y, 9, grid)
    circle(46, y + 2, 8, back)
  }
  line('M63 21V1325', '#efc3ae', 1.5)
  txt(80, 136, 'LinkedIn', 88, 400, ink, -4.6, head)
  txt(80, 222, 'Wrapped', 88, 400, ink, -4.6, head)
  txt(503, 222, String(d.year), 88, 400, teal, -4.6, head)
  group('translate(53 6) scale(.94) rotate(4 911 149)')
  for (let j = 5; j > 0; j--)
    rect(
      816 - j,
      60 - j,
      194 + j * 2,
      194 + j * 2,
      2 + j,
      ink,
      'opacity=".034"',
    )
  rect(813, 55, 194, 194, 2, '#fffffd', 'stroke="#bdc6bc" stroke-width="1.2"')
  if (img)
    s +=
      '<image x="822" y="64" width="176" height="176" preserveAspectRatio="xMidYMid slice" xlink:href="' +
      img +
      '"/>'
  else {
    rect(822, 64, 176, 176, 0, tab)
    star(910, 153, 2.1)
  }
  group('rotate(-13 916 58)')
  rect(862, 38, 110, 32, 1, 'url(#tape)', 'opacity=".86"')
  end()
  end()
  function metric(i) {
    const [light, c] = colors[i],
      x = 85 + i * 314,
      t = 273,
      w = 300
    rect(x, t, w, 184, 18, light)
    rect(
      x,
      t,
      w,
      184,
      18,
      'none',
      `stroke="${c}" stroke-opacity=".19" stroke-width="1.4"`,
    )
    txt(
      x + 20,
      312,
      ['Impressions', 'Engagements', 'New followers'][i],
      25,
      700,
      c,
      -0.8,
    )
    const sum = totals[i]
    const full = (i === 2 && sum > 0 ? '+' : '') + sum.toLocaleString('en-US')
    const display =
      Math.abs(sum) < 1e8
        ? full
        : (i === 2 && sum > 0 ? '+' : '') +
          new Intl.NumberFormat('en-US', {
            notation: 'compact',
            maximumFractionDigits: 1,
          }).format(sum)
    txt(
      x + 18,
      369,
      display,
      fit(display, 56, 800, -2.7, 'Inter', 266, 33),
      800,
      ink,
      -2.7,
    )
    const values = d.months.slice(first, last + 1).map((row) => row[i])
    const peak = Math.max(...values),
      low = Math.min(...values)
    const transform = (n) => Math.sign(n) * Math.log1p(Math.abs(n))
    const base = low === peak ? Math.min(0, low) : low > 0 ? low / 2 : low
    const floor = transform(base),
      span = transform(peak) - floor
    const height = (n) => (span ? (transform(n) - floor) / span : 0)
    const pts = values.map((n, k) => [
      x + 21 + (values.length === 1 ? 0.5 : k / (values.length - 1)) * (w - 42),
      424 - 46 * height(n),
    ])
    if (pts.length > 1) {
      const path = 'M' + pts.map(([a, b]) => a + ' ' + b).join('L')
      line(path + 'V424H' + (x + 21) + 'Z', 'none', 0, c, 'opacity=".085"')
      line(path, c, 3.5)
    }
    if (peak !== low || pts.length === 1) {
      const [px, py] = pts[values.indexOf(peak)]
      circle(px, py, 5.4, c)
    }
    const partial = from.slice(5) !== '01-01' || to.slice(5) !== '12-31'
    stamp(
      x + 19,
      446,
      labels[first] + (partial ? ' ' + Number(from.slice(-2)) : ''),
      15,
      c,
    )
    stamp(
      x + w - 18,
      446,
      labels[last] + (partial ? ' ' + Number(to.slice(-2)) : ''),
      15,
      c,
      'end',
    )
  }
  for (let i = 0; i < 3; i++) metric(i)
  const rows = report.rows
  stamp(93, 503, 'SUBJECT', 19)
  stamp(370, 503, 'SUPPORTING EVIDENCE', 19)
  stamp(962, 503, 'GRADE', 19, teal, 'middle')
  line('M86 518H1012', teal, 2.1)
  const rowHeight = (1142 - 518) / rows.length
  for (let j = 0; j < rows.length; j++) {
    const { month, subject, evidence, grade } = rows[j],
      y = 518 + (j + 0.5) * rowHeight - 52
    const award = grade === 'A+',
      rot = [-7, 4, -7, 5, -8][j]
    stamp(93, y + 36, month, 18, slate)
    txt(
      93,
      y + 72,
      subject,
      fit(subject, 25.5, 700, -1.1, 'Inter', 253, 21),
      700,
      ink,
      -1.1,
    )
    const size = Math.min(
      ...evidence.map((t) =>
        fit(t, 27, 500, -0.8, 'Inter', award ? 453 : 523, 23),
      ),
    )
    evidence.forEach((t, i) =>
      txt(
        370,
        y + (evidence.length === 1 ? 61 : 44) + i * 33,
        t,
        size,
        500,
        ink,
        -0.8,
      ),
    )
    pen(
      962,
      y + 72,
      grade.replace('-', '–'),
      65,
      award ? teal : red,
      rot,
      'middle',
    )
    if (award) star(865, y + 53, 0.91)
    if (grade === 'F')
      line(
        'M990 ' +
          (y + 17) +
          'c-46 -17 -80 7 -76 38c5 40 76 37 90 -1c13 -36 -24 -51 -58 -38',
        red,
        3.6,
      )
    const lastRow = j === rows.length - 1
    line(
      'M86 ' + (518 + (j + 1) * rowHeight) + 'H1012',
      lastRow ? teal : rule,
      lastRow ? 2.1 : 1.35,
    )
  }
  rect(85, 1164, 927, 135, 8, '#fff0b9')
  stamp(109, 1214, d.year + 1 + ' HOMEWORK', 21, ink)
  pen(
    323,
    1221,
    report.homework,
    fit(report.homework, 47, 700, 0, hand, 650, 35),
    ink,
    -1,
  )
  pen(
    106,
    1281,
    report.punchline,
    fit(report.punchline, 51, 700, 0, hand, 880, 38),
    red,
    -0.7,
  )
  return s + '</svg>'
}
function render(svg, width) {
  const png = new Resvg(svg, { font, fitTo: { mode: 'width', value: width } })
    .render()
    .asPng()
  const p = PNG.sync.read(png)
  let seed = 451
  for (let k = 0; k < p.data.length; k += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    let noise = (seed & 255) < 34 ? (seed >>> 28) * 0.34 - 2.55 : 0
    for (let j = 0; j < 3; j++)
      p.data[k + j] = Math.max(
        0,
        Math.min(255, Math.round(p.data[k + j] + noise)),
      )
  }
  return PNG.sync.write(p)
}
function main([statsFile, reportFile, dir, flag, file, ...extra]) {
  if (
    !dir ||
    (flag !== undefined && (flag !== '--photo' || !file)) ||
    extra.length
  )
    throw Error(
      'Usage: node scripts/render.cjs stats.json report.json OUTPUT_DIR [--photo portrait.jpg]',
    )
  const json = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
  const d = json(statsFile),
    report = json(reportFile)
  const svg = draw(d, report, photo(file))
  fs.mkdirSync(dir, { recursive: true })
  for (const [name, width] of [
    ['preview', 1080],
    ['linkedin-wrapped-' + d.year, 2160],
  ]) {
    fs.writeFileSync(path.join(dir, name + '.png'), render(svg, width))
  }
  fs.writeFileSync(path.join(dir, 'caption.txt'), report.caption.trim() + '\n')
  console.log('Wrote blue report card, preview and caption to ' + dir)
}
module.exports = { draw, render, validate }
if (require.main === module)
  try {
    main(process.argv.slice(2))
  } catch (err) {
    console.error(err.message)
    process.exitCode = 1
  }
