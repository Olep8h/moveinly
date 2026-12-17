import { useId } from 'react'
import { Link } from '@tanstack/react-router'
import { Disclosure } from '#/components/disclosure/Disclosure'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { NativeSelect } from '#/components/ui/native-select'
import { FlatPreview } from '#/features/projectStart/components/FlatPreview'
import { layoutChoices } from '#/features/projectStart/templateForm'
import { useTrySize } from '../useTrySize'
import { TRIAL_ID } from '../trySize'
import type { Ref } from 'react'
import type { Layout } from '#/domain'

/**
 * "Začněte plochou bytu": the first step, with no account. The button takes the area and the
 * layout through the sign-up in the address, so nobody types them twice.
 */
export function TrySize(props: { ref?: Ref<HTMLElement> }) {
  const tried = useTrySize()
  const id = useId()
  return (
    <section
      ref={props.ref}
      id={TRIAL_ID}
      aria-labelledby={`${id}-heading`}
      className="bg-card flex scroll-mt-4 flex-col gap-4 rounded-xl border p-5"
    >
      <h2
        id={`${id}-heading`}
        className="text-xl font-semibold tracking-tight text-balance"
      >
        Začněte plochou bytu
      </h2>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-area`}>Plocha v&nbsp;m²</Label>
          <Input
            id={`${id}-area`}
            inputMode="decimal"
            autoComplete="off"
            maxLength={10}
            value={tried.area}
            aria-invalid={tried.say === null || undefined}
            aria-describedby={`${id}-note`}
            onChange={(event) => tried.setArea(event.currentTarget.value)}
            className="tabular-nums"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-layout`}>Dispozice</Label>
          <NativeSelect
            id={`${id}-layout`}
            value={tried.layout}
            onChange={(event) =>
              tried.setLayout(event.currentTarget.value as Layout)
            }
          >
            {layoutChoices('cs').map((layout) => (
              <option key={layout} value={layout}>
                {layout === 'other' ? 'Jiná nebo nevím' : layout}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <p id={`${id}-note`} className="text-muted-foreground text-sm">
        Plocha jako ve smlouvě, bez balkonu.
      </p>
      <FlatPreview areaM2={tried.areaM2} sides={tried.sides} />
      <p role="status" className={tried.say === null ? 'text-destructive' : ''}>
        {tried.say ?? 'Zadejte plochu v m², od 15 do 300.'}
      </p>
      <div className="flex flex-col items-start gap-2">
        <Button asChild>
          <Link
            to="/account"
            search={{ mode: 'sign-up', next: tried.next }}
            data-testid="try-size-go"
          >
            Pokračovat ve vlastním plánu
          </Link>
        </Button>
        <p className="text-muted-foreground text-sm">
          K&nbsp;uložení plánu si založíte účet, stačí e-mail. Plochu
          a&nbsp;dispozici už znovu zadávat nebudete.
        </p>
      </div>
      <Disclosure look="inline" label="Co s obrysem dál" className="-my-2">
        <p>
          Zadejte plochu a&nbsp;dispozici. Uvidíte obrys bytu a&nbsp;místnosti,
          na které ho rozdělíte.
        </p>
        <p>
          Obrys je začátek, ne hotový byt. Poměr stran upravíte podle
          skutečnosti a&nbsp;místnosti oddělíte stěnami: nakreslíte čáru od
          jedné strany ke druhé a&nbsp;z&nbsp;jedné místnosti jsou dvě.
        </p>
      </Disclosure>
    </section>
  )
}
