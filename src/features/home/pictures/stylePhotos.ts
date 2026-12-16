/**
 * Step 1's four rooms: photos of the style quiz itself (`public/quiz/`, sources in its
 * `SOURCES.md`), one look each, with the ground that stands until a photo has come.
 */
export const STYLE_PHOTOS = [
  { id: 'scandinavian-pexels-10767386', ground: '#c9d0d4' },
  { id: 'industrial-pexels-29252608', ground: '#cbbfb0' },
  { id: 'japandi-pexels-29383010', ground: '#b9ab9b' },
  { id: 'mid-century-pexels-18657159', ground: '#d3a673' },
] as const

export const stylePhotoSrc = (id: string) => `/quiz/${id}-640.webp`

let areWarm = false

/** Fetches the photos once, ahead of step 1, so it does not open on empty tiles. */
export function warmStylePhotos() {
  if (areWarm) return
  areWarm = true
  for (const { id } of STYLE_PHOTOS) {
    const photo = new Image()
    photo.fetchPriority = 'low'
    photo.src = stylePhotoSrc(id)
  }
}
