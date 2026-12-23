import { formatDate, teamHue } from './format'
import { MODE_LABEL, type Draw, type Player } from './types'

// The leading quote stops spreadsheets from running a cell as a formula.
const cell = (v: string | number) => {
  const s = String(v)
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`
}
/** Semicolons + BOM: opens correctly in French Excel, accents included. */
export const toCsv = (rows: (string | number)[][]) => '\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\r\n')

function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}
const downloadCsv = (rows: (string | number)[][], name: string) =>
  download(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }), name)

export const drawTitle = (d: Pick<Draw, 'number'>) => (d.number ? `Tirage n° ${d.number}` : 'Tirage non confirmé')
const fileName = (d: Draw, ext: string) => `sup-isi-equipes-${d.number ? `tirage-${d.number}` : 'brouillon'}.${ext}`

export function exportPlayers(players: Player[]) {
  downloadCsv(
    [['Nom complet', 'Groupe', "Date d'inscription"], ...players.map((p) => [p.full_name, p.group, formatDate(p.created_at)])],
    `sup-isi-inscriptions-${new Date().toISOString().slice(0, 10)}.csv`,
  )
}

export function exportTeamsCsv(draw: Draw) {
  downloadCsv(
    [
      ['Équipe', 'Joueur', 'Groupe'],
      ...draw.teams.flatMap((t) => t.players.map((p) => [t.name, p.full_name, p.group])),
      ...draw.unassigned.map((p) => ['Non affecté', p.full_name, p.group]),
    ],
    fileName(draw, 'csv'),
  )
}

export async function exportTeamsPdf(draw: Draw) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const M = 14, GAP = 6, W = (210 - 2 * M - GAP) / 2, H = 50
  const fit = (s: string, width: number) => {
    if (doc.getTextWidth(s) <= width) return s
    while (s && doc.getTextWidth(s + '…') > width) s = s.slice(0, -1)
    return s + '…'
  }
  const header = () => {
    doc.setFillColor('#080B12').rect(0, 0, 210, 30, 'F')
    doc.setFillColor('#B6FF00').rect(0, 30, 210, 1.2, 'F')
    doc.setFont('helvetica', 'bold').setFontSize(18).setTextColor('#FFFFFF').text('SUP ISI FOOTBALL CUP', M, 14)
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor('#C8CFDB')
    const date = formatDate(draw.confirmed_at ?? draw.created_at).replace(/[\u202f\u00a0]/g, ' ')
    doc.text(`${drawTitle(draw)}  |  ${MODE_LABEL[draw.mode]}  |  ${date}`, M, 22)
  }
  header()
  let y = 40
  const ensure = (h: number) => {
    if (y + h > 280) {
      doc.addPage()
      header()
      y = 40
    }
  }
  draw.teams.forEach((team, i) => {
    if (i % 2 === 0) ensure(H)
    const x = M + (i % 2) * (W + GAP)
    doc.setDrawColor('#D5DAE3').setLineWidth(0.3).rect(x, y, W, H)
    const [r, g, b] = hslToRgb(teamHue(team.number), 0.8, 0.42)
    doc.setFillColor(r, g, b).rect(x, y, W, 1.8, 'F')
    doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor('#080B12').text(team.name.toUpperCase(), x + 5, y + 10)
    doc.setFontSize(10.5)
    team.players.forEach((p, j) => {
      const py = y + 18 + j * 6.4
      doc.setFont('helvetica', 'normal').setTextColor('#1C2333').text(`${j + 1}.  ${fit(p.full_name, W - 26)}`, x + 5, py)
      doc.setTextColor('#5B6475').text(p.group, x + W - 5, py, { align: 'right' })
    })
    if (i % 2 === 1 || i === draw.teams.length - 1) y += H + GAP
  })
  if (draw.unassigned.length) {
    ensure(16 + draw.unassigned.length * 6)
    doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor('#080B12').text('JOUEURS NON AFFECTÉS', M, y + 6)
    doc.setFont('helvetica', 'normal').setFontSize(10.5)
    draw.unassigned.forEach((p, j) => doc.text(`${p.full_name} (${p.group})`, M, y + 13 + j * 6))
  }
  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p).setFontSize(9).setTextColor('#5B6475').text('© SUP ISI FOOTBALL CUP', M, 290)
    doc.text(`${p} / ${pages}`, 210 - M, 290, { align: 'right' })
  }
  download(doc.output('blob'), fileName(draw, 'pdf'))
}

function hslToRgb(h: number, s: number, l: number) {
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [f(0), f(8), f(4)]
}
