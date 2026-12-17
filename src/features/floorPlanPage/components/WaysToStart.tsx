import { PageSection } from './PageSection'

const CARD = 'bg-card flex flex-col gap-1 rounded-xl border px-5 py-4'

/** "Tři způsoby, jak začít". */
export function WaysToStart() {
  return (
    <PageSection heading="Tři způsoby, jak začít">
      <ul className="flex flex-col gap-3">
        <li className={CARD}>
          <h3 className="font-semibold">Podle plochy ze smlouvy</h3>
          <p>
            Když ještě nemáte přesné rozměry. Z&nbsp;jednoho čísla dostanete
            obrys, rozdělíte ho stěnami a&nbsp;míry zpřesníte po předání bytu.
          </p>
        </li>
        <li className={CARD}>
          <h3 className="font-semibold">Podle plánu od developera</h3>
          <p>
            Nahrajete obrázek půdorysu, označíte na něm jednu známou délku
            a&nbsp;místnosti obkreslíte. Umíme plán i&nbsp;přečíst
            a&nbsp;místnosti, dveře a&nbsp;okna nakreslit za vás.{' '}
            <span className="bg-accent text-accent-foreground rounded-full px-2.5 py-0.5 text-[13px] font-medium whitespace-nowrap">
              beta, na žádost
            </span>
          </p>
        </li>
        <li className={CARD}>
          <h3 className="font-semibold">Od nuly</h3>
          <p>
            Když máte metr v&nbsp;ruce. Kreslíte místnost po místnosti
            a&nbsp;délku každé stěny napíšete číslem.
          </p>
        </li>
      </ul>
    </PageSection>
  )
}
