import { useId, useRef } from 'react'
import { Link } from '@tanstack/react-router'
import { LoaderCircle } from 'lucide-react'
import { Button, buttonVariants } from '#/components/ui/button'
import { Label } from '#/components/ui/label'
import { NativeSelect } from '#/components/ui/native-select'
import { layoutName } from '#/features/editor/divide/layoutNames'
import { StepHeading } from '#/features/planFromPicture/components/StepHeading'
import { formatLength } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { layoutChoices } from '../templateForm'
import { FlatPreview } from './FlatPreview'
import { TemplateField } from './TemplateField'
import type { Layout } from '#/domain'
import type { useTemplateStart } from '../useTemplateStart'

/**
 * "The size of your flat": its area from the contract, and if one likes its layout, width and
 * ceiling; the box is drawn as they are typed. "Continue" makes the project and opens it.
 */
export function TemplateStep(props: {
  focus: boolean
  into: string | null
  template: ReturnType<typeof useTemplateStart>
}) {
  const { template } = props
  const { fields, reading, errors } = template
  const id = useId()
  const refs = {
    area: useRef<HTMLInputElement>(null),
    width: useRef<HTMLInputElement>(null),
    ceiling: useRef<HTMLInputElement>(null),
  }
  return (
    <form
      noValidate
      className="motion-safe:animate-screen-in flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        const wrong = template.submit()
        if (wrong !== null) refs[wrong].current?.focus()
      }}
    >
      <div className="flex flex-col gap-2">
        <StepHeading focus={props.focus}>{m.template_title()}</StepHeading>
        <p className="text-muted-foreground text-pretty">{m.template_sub()}</p>
      </div>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <TemplateField
            id={`${id}-area`}
            label={m.template_area()}
            unit="m²"
            isRequired
            value={fields.area}
            hint={m.template_area_hint()}
            error={errors.area ? m.template_area_error() : null}
            inputRef={refs.area}
            onChange={(area) => template.change({ area })}
          />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-layout`}>{m.template_layout()}</Label>
            <NativeSelect
              id={`${id}-layout`}
              value={fields.layout}
              aria-describedby={`${id}-layout-note`}
              onChange={(event) =>
                template.change({ layout: event.currentTarget.value as Layout })
              }
            >
              {layoutChoices(getLocale()).map((layout) => (
                <option key={layout} value={layout}>
                  {layoutName(layout)}
                </option>
              ))}
            </NativeSelect>
            <p
              id={`${id}-layout-note`}
              className="text-muted-foreground text-sm text-pretty"
            >
              {m.template_layout_hint()}
            </p>
          </div>
          <TemplateField
            id={`${id}-width`}
            label={m.template_width()}
            unit="m"
            value={fields.width}
            hint={m.template_width_hint()}
            error={errors.width ? m.template_width_error() : null}
            inputRef={refs.width}
            onChange={(width) => template.change({ width })}
          />
          <TemplateField
            id={`${id}-ceiling`}
            label={m.template_ceiling()}
            unit="m"
            value={fields.ceiling}
            hint={m.template_ceiling_hint()}
            error={errors.ceiling ? m.template_ceiling_error() : null}
            inputRef={refs.ceiling}
            onChange={(ceiling) => template.change({ ceiling })}
          />
        </div>
        <FlatPreview
          areaM2={reading.areaM2}
          sides={reading.sides}
          onWidth={(mm) =>
            template.change({
              width: formatLength(mm, { unit: 'm', locale: getLocale() }),
            })
          }
        />
      </div>
      {template.failed && (
        <p role="alert" className="text-destructive text-sm">
          {m.projects_action_failed()}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={template.isBusy}>
          {template.isBusy && (
            <LoaderCircle
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
            />
          )}
          {m.template_create()}
        </Button>
        <Link
          to="/projects/new"
          search={{ into: props.into ?? undefined }}
          className={buttonVariants({ variant: 'ghost' })}
        >
          {m.template_back()}
        </Link>
      </div>
    </form>
  )
}
