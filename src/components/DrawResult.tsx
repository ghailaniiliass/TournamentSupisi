import { Download, FileText, Printer } from 'lucide-react'
import { useState } from 'react'
import { drawTitle, exportTeamsCsv, exportTeamsPdf } from '../lib/exports'
import { formatDate } from '../lib/format'
import type { Draw } from '../lib/types'
import { Button, GroupBadge, Notice, TeamGrid } from './ui'

export function ExportButtons({ draw }: { draw: Draw }) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const pdf = async () => {
    setBusy(true)
    setFailed(false)
    await exportTeamsPdf(draw).catch((e) => {
      console.error(e)
      setFailed(true)
    })
    setBusy(false)
  }
  return (
    <div className="no-print grid gap-3">
      <div className="flex flex-wrap gap-2.5">
        <Button onClick={pdf} busy={busy}><FileText className="size-5" aria-hidden /> Exporter en PDF</Button>
        <Button onClick={() => exportTeamsCsv(draw)}><Download className="size-5" aria-hidden /> Télécharger la liste</Button>
        <Button onClick={() => window.print()}><Printer className="size-5" aria-hidden /> Imprimer</Button>
      </div>
      {failed && <Notice>Le PDF n’a pas pu être créé. Réessayez ou utilisez Imprimer.</Notice>}
    </div>
  )
}

export function DrawResult({ draw }: { draw: Draw }) {
  return (
    <div className="grid gap-6">
      <div className="print-only">
        <h1 style={{ fontSize: 28 }}>SUP ISI FOOTBALL CUP</h1>
        <p>{drawTitle(draw)}, {formatDate(draw.confirmed_at ?? draw.created_at)}</p>
      </div>
      <TeamGrid teams={draw.teams} />
      {draw.unassigned.length > 0 && (
        <section className="team-card glass p-5">
          <h2 className="text-3xl">Joueurs non affectés</h2>
          <ul className="mt-4 flex flex-wrap gap-x-7 gap-y-2">
            {draw.unassigned.map((p, i) => (
              <li key={i} className="flex items-center gap-2.5">{p.full_name} <GroupBadge group={p.group} /></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
