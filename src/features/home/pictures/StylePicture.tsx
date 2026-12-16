import { useId } from 'react'
import { m } from '#/paraglide/messages'
import { STYLE_PHOTOS, stylePhotoSrc } from './stylePhotos'

const TILE = { width: 165, height: 105 }
const PLACES = [
  { x: 10, y: 10 },
  { x: 185, y: 10 },
  { x: 10, y: 125 },
  { x: 185, y: 125 },
]
const TILES = STYLE_PHOTOS.map((photo, index) => ({
  ...photo,
  ...PLACES[index],
  ...TILE,
}))

/** Step 1: four rooms of the style quiz, one of them picked. */
export function StylePicture() {
  const clipId = useId()
  return (
    <svg
      viewBox="0 0 360 240"
      role="img"
      aria-label={m.home_picture_style()}
      className="block h-auto w-full"
    >
      <clipPath id={clipId}>
        {TILES.map(({ id, x, y, width, height }) => (
          <rect key={id} x={x} y={y} width={width} height={height} rx="12" />
        ))}
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        {TILES.map(({ id, ground, ...box }) => (
          <g key={id}>
            <rect {...box} fill={ground} />
            <image
              {...box}
              href={stylePhotoSrc(id)}
              preserveAspectRatio="xMidYMid slice"
            />
          </g>
        ))}
      </g>
      <rect
        x="183"
        y="123"
        width="169"
        height="109"
        rx="14"
        fill="none"
        strokeWidth="4"
        className="stroke-primary"
      />
      <circle cx="334" cy="142" r="13" className="fill-primary" />
      <path
        d="M328 142l4 4 8-8"
        stroke="#fff"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  )
}
