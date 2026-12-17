import { Disclosure } from '#/components/disclosure/Disclosure'
import { PageSection } from '#/features/guides/components/PageSection'

/** "A projde to dveřmi?": with the plain sentence, never folded, that moveinly does not check it. */
export function ThroughTheDoor() {
  return (
    <PageSection heading={'A\u00a0projde to dveřmi?'}>
      <p>
        Pohovka, která se vejde do pokoje, se ještě musí dostat do bytu.
        moveinly kontroluje místo v&nbsp;pokoji, cestu do bytu ne.
      </p>
      <div className="divide-y border-y">
        <Disclosure label="Co změřit na cestě">
          <p>
            Změřte každé zúžení na cestě: dveře domu, výtah, podestu na
            schodech, chodbu a&nbsp;dveře pokoje. U&nbsp;dveří měřte volný otvor
            při otevřeném křídle. U&nbsp;dveří označených jako 80&nbsp;cm to
            bývá i&nbsp;o&nbsp;několik centimetrů méně.
          </p>
        </Disclosure>
        <Disclosure label="Kdy pohovka projde">
          <p>
            Pohovka projde rovně, když je její výška nebo hloubka menší než
            šířka otvoru a&nbsp;před dveřmi je místo na celou její délku. Když
            tam místo není, rozhoduje otáčení, a&nbsp;to na papíře spolehlivě
            neověříte. Zeptejte se prodejce, jestli jdou odmontovat nohy nebo
            opěradlo a&nbsp;v&nbsp;kolika balících pohovka přijde.
          </p>
        </Disclosure>
      </div>
    </PageSection>
  )
}
