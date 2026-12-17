import { useId } from 'react'
import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { NativeSelect } from '#/components/ui/native-select'
import { FlatPreview } from '#/features/projectStart/components/FlatPreview'
import { layoutChoices } from '#/features/projectStart/templateForm'
import { useTrySize } from '../useTrySize'
import type { Layout } from '#/domain'

/**
 * "Začněte plochou bytu": the first step, with no account. The button takes the area and the
 * layout through the sign-up in the address, so nobody types them twice.
 */
export function TrySize() {
  const tried = useTrySize()
  const id = useId()
  return (
    <div className="bg-card flex flex-col gap-4 rounded-xl border p-5">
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
    </div>
  )
}
