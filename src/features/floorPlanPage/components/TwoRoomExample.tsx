import {
  TWO_ROOM_FLAT,
  contractArea,
  czechNumber,
  roomsTotal,
} from '../examples'
import { ExamplePlan } from './ExamplePlan'
import { PageSection } from '#/features/guides/components/PageSection'
import { RoomsTable } from './RoomsTable'
import { Sizes } from './Sizes'
import { SourceLink } from '#/features/guides/components/SourceLink'

/** "Ukázkový půdorys bytu 2+kk": the drawing, the table, and why the rooms add up to less. */
export function TwoRoomExample() {
  const rooms = roomsTotal(TWO_ROOM_FLAT)
  const contract = contractArea(TWO_ROOM_FLAT)
  return (
    <PageSection heading={'Ukázkový půdorys bytu 2+kk, 50 m²'}>
      <figure className="bg-card flex flex-col gap-3 rounded-xl border p-5">
        <ExamplePlan
          flat={TWO_ROOM_FLAT}
          description="Půdorys bytu 2+kk, uvnitř 8 × 6,25 metru: obývací pokoj s kuchyní, ložnice, předsíň a koupelna."
        />
        <figcaption className="text-muted-foreground text-sm">
          Ukázka nakreslená pro tento článek, ne konkrétní byt. Rozměry
          v&nbsp;centimetrech, příčky 10&nbsp;cm.
        </figcaption>
      </figure>
      <Sizes of="bytu 2+kk">
        <p>
          Obrys 800 × 625 cm, okna na jedné straně, vchod na druhé. Všechny
          dveře kromě vchodových vedou z&nbsp;předsíně.
        </p>
        <RoomsTable
          flat={TWO_ROOM_FLAT}
          caption={'Místnosti ukázkového bytu 2+kk'}
        />
        <p>
          Místnosti dávají {czechNumber(rooms, 2)}&nbsp;m², ve smlouvě by ale
          stálo {czechNumber(contract, 1)}&nbsp;m². Rozdíl{' '}
          {czechNumber(contract - rooms, 2)}&nbsp;m² zabírají příčky. Do
          podlahové plochy se totiž počítají i&nbsp;stěny uvnitř bytu, balkon
          naopak ne (
          <SourceLink href="https://www.zakonyprolidi.cz/cs/2013-366">
            nařízení vlády č.&nbsp;366/2013&nbsp;Sb.
          </SourceLink>
          ). Podle toho poznáte, jestli váš půdorys sedí.
        </p>
      </Sizes>
    </PageSection>
  )
}
