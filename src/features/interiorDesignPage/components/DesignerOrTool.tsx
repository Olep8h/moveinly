import { Disclosure } from '#/components/disclosure/Disclosure'
import { PageSection } from '#/features/guides/components/PageSection'

/** "Designér, nebo online nástroj?": when a designer is worth it, folded. */
export function DesignerOrTool() {
  return (
    <PageSection heading="Designér, nebo online nástroj?">
      <p>
        Online nástroj se hodí, když si chcete byt zařídit sami, porovnat
        varianty a&nbsp;hlídat rozpočet.
      </p>
      <Disclosure label="Kdy se vyplatí designér">
        <p>
          Interiérový designér přinese zkušenost, vlastní dodavatele
          a&nbsp;dohled nad realizací. Vyplatí se u&nbsp;rekonstrukce,
          atypického bytu nebo když na zařizování nemáte čas. Obojí jde
          dohromady: plán z&nbsp;moveinly můžete designérovi poslat v&nbsp;PDF.
        </p>
      </Disclosure>
    </PageSection>
  )
}
