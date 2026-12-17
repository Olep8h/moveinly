import { czechNumber, roomArea, roomsTotal } from '../examples'
import type { ExampleFlat } from '../examples'

/** The rooms of an example flat: sides in centimetres, areas, and what they add up to. */
export function RoomsTable(props: { flat: ExampleFlat; caption: string }) {
  const { rooms } = props.flat
  return (
    <table className="w-full border-collapse text-[15px] tabular-nums">
      <caption className="text-muted-foreground pb-2 text-left text-sm">
        {props.caption}
      </caption>
      <thead>
        <tr className="text-muted-foreground border-b text-left text-sm">
          <th scope="col" className="py-2 pr-3 font-normal">
            Místnost
          </th>
          <th scope="col" className="py-2 pr-3 font-normal">
            Rozměry
          </th>
          <th scope="col" className="py-2 text-right font-normal">
            Plocha
          </th>
        </tr>
      </thead>
      <tbody>
        {rooms.map((room) => (
          <tr key={room.name} className="border-b">
            <th scope="row" className="py-2.5 pr-3 text-left font-normal">
              {room.name}
            </th>
            <td className="py-2.5 pr-3 whitespace-nowrap">
              {room.width / 10} × {room.depth / 10} cm
            </td>
            <td className="py-2.5 text-right whitespace-nowrap">
              {czechNumber(roomArea(room), 2)} m²
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="font-semibold">
          <th scope="row" colSpan={2} className="py-2.5 text-left">
            Místnosti celkem
          </th>
          <td className="py-2.5 text-right whitespace-nowrap">
            {czechNumber(roomsTotal(props.flat), 2)} m²
          </td>
        </tr>
      </tfoot>
    </table>
  )
}
