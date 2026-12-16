import { materialPhotoPath } from '#/domain'
import { askedMaterialName } from '../names'
import { CHOICE_CLASS } from './choiceClass'
import type { AskedMaterialId } from '#/domain'

/** A material close up: a checkbox whose label is its name (the picture says nothing more). */
export function MaterialTile(props: {
  material: AskedMaterialId
  isPicked: boolean
  onToggle: () => void
}) {
  return (
    <label className={CHOICE_CLASS}>
      <img
        src={materialPhotoPath(props.material)}
        width={400}
        height={300}
        alt=""
        decoding="async"
        className="bg-muted aspect-[4/3] w-full object-cover"
      />
      <span className="flex items-center justify-between gap-2 border-t px-3 py-2.5 text-sm font-medium">
        <span className="block first-letter:uppercase">
          {askedMaterialName(props.material)}
        </span>
        <input
          type="checkbox"
          checked={props.isPicked}
          onChange={props.onToggle}
          className="accent-primary size-5 shrink-0 cursor-pointer"
        />
      </span>
    </label>
  )
}
