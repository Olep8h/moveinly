/**
 * "Celý byt si pak projdete ve 3D": a still of the editor's 3D view (owner, 2026-12-18, in place of a
 * live 3D trial), made by `scripts/screenshots/guide-3d.shots.ts`. Loaded only near the screen.
 */
export function ModelPicture() {
  return (
    <figure className="flex flex-col gap-3">
      <img
        src="/guides/navrh-3d-720.webp"
        srcSet="/guides/navrh-3d-720.webp 720w, /guides/navrh-3d-1440.webp 1440w"
        sizes="(min-width: 720px) 672px, calc(100vw - 48px)"
        width={720}
        height={450}
        loading="lazy"
        decoding="async"
        alt="Byt 2+kk ve 3D shora: obývací pokoj s kuchyňskou linkou, jídelním stolem a pohovkou, ložnice s postelí a skříní, předsíň a koupelna s vanou"
        className="bg-muted aspect-[8/5] w-full rounded-xl border object-cover"
      />
      <figcaption className="text-muted-foreground text-[15px]">
        Celý byt si pak projdete ve 3D. Takhle vypadá plán bytu 2+kk
        s&nbsp;nábytkem, jak ho moveinly ukáže jedním kliknutím.
      </figcaption>
    </figure>
  )
}
