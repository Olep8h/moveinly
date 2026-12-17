import { FileText, Image, Ruler } from 'lucide-react'
import { PageSection } from './PageSection'
import { WayCard } from './WayCard'

/** "Tři způsoby, jak začít": a card each, one line, the rest folded. */
export function WaysToStart() {
  return (
    <PageSection heading="Tři způsoby, jak začít">
      <ul className="grid gap-3 sm:grid-cols-3">
        <WayCard
          icon={FileText}
          title="Podle plochy ze smlouvy"
          line="Když ještě nemáte přesné rozměry."
        >
          Z&nbsp;jednoho čísla dostanete obrys, rozdělíte ho stěnami a&nbsp;míry
          zpřesníte po předání bytu.
        </WayCard>
        <WayCard
          icon={Image}
          title="Podle plánu od developera"
          line="Když máte obrázek půdorysu."
        >
          Nahrajete obrázek půdorysu, označíte na něm jednu známou délku
          a&nbsp;místnosti obkreslíte. Umíme plán i&nbsp;přečíst
          a&nbsp;místnosti, dveře a&nbsp;okna nakreslit za vás.{' '}
          <span className="bg-accent text-accent-foreground rounded-full px-2.5 py-0.5 text-[13px] font-medium whitespace-nowrap">
            beta, na žádost
          </span>
        </WayCard>
        <WayCard icon={Ruler} title="Od nuly" line="Když máte metr v ruce.">
          Začnete prázdným listem, kreslíte místnost po místnosti a&nbsp;délku
          každé stěny napíšete číslem.
        </WayCard>
      </ul>
    </PageSection>
  )
}
