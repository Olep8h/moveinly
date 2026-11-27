import { describe, expect, it } from 'vitest'
import { materialsOf, paletteOf } from './productTags'

describe('paletteOf', () => {
  it.each([
    ['béžová', 'neutral'],
    ['šedá', 'neutral'],
    ['sivá', 'neutral'],
    ['bílá', 'light'],
    ['biela', 'light'],
    ['světlá/šedá', 'light'],
    ['tmavá/šedá', 'dark'],
    ['modrá/tmavá', 'dark'],
    ['tmavě modrá', 'dark'],
    ['dub tmavý', 'dark'],
    ['černá', 'dark'],
    ['čierna', 'dark'],
    ['přírodní', 'warm'],
    ['Hnedá', 'warm'],
    ['dub sonoma', 'warm'],
    ['zelená', 'colourful'],
    ['barevná', 'colourful'],
    ['farebná', 'colourful'],
    ['vzor', 'colourful'],
    ['hnědá/oranžová/červená', 'colourful'],
    ['béžová/bílá', 'neutral'],
    // Several calm colours are not colourful; two bright ones, or a bright one among three, are.
    ['béžová/bílá/hnědá', 'neutral'],
    ['béžová/bílá/hnědá/přírodní', 'neutral'],
    ['zelená/modrá', 'colourful'],
    ['béžová/hnědá/zelená', 'colourful'],
    ['bordová', 'colourful'],
    ['olivová', 'colourful'],
    ['grafitová', 'dark'],
    ['khaki', 'warm'],
    ['smotanová', 'light'],
    ['svetlosivá', 'light'],
    ['světlešedá', 'light'],
    ['tmavošedá', 'dark'],
    ['medená', 'warm'],
  ])('%s is %s', (colour, palette) => {
    expect(paletteOf(colour)).toBe(palette)
  })

  it('nothing to read gives null', () => {
    expect(paletteOf(null)).toBeNull()
    expect(paletteOf('  ')).toBeNull()
    expect(paletteOf('majestic')).toBeNull()
  })
})

describe('materialsOf', () => {
  it('wood takes its shade from the colour', () => {
    expect(materialsOf(['dřevo masiv'], 'přírodní', 'table')).toEqual([
      'light-wood',
    ])
    // The main colour (the first part) and a shade written as its own part tint the wood;
    // another colour after a slash is of the legs or the frame and does not.
    expect(materialsOf(['masívne drevo'], 'tmavá/hnedá', 'table')).toEqual([
      'dark-wood',
    ])
    expect(materialsOf(['dřevo'], 'hnědá', 'table')).toEqual(['dark-wood'])
    expect(materialsOf(['dřevo'], 'hnědá/světlá', 'table')).toEqual([
      'light-wood',
    ])
    expect(materialsOf(['dřevo'], 'dub sonoma/černá', 'table')).toEqual([
      'light-wood',
    ])
    expect(materialsOf(['dřevo'], 'ořech', 'table')).toEqual(['dark-wood'])
    expect(materialsOf(['drevo'], null, 'table')).toEqual(['wood'])
    // "Dark" next to a wood's name makes it dark; a dark species does too.
    expect(materialsOf(['dřevo'], 'dub tmavý', 'table')).toEqual(['dark-wood'])
    expect(materialsOf(['dřevo'], 'přírodní/tmavá', 'table')).toEqual([
      'dark-wood',
    ])
    expect(materialsOf(['dřevo'], 'bílá/hnědá', 'table')).toEqual([
      'light-wood',
    ])
    expect(materialsOf(['lamino'], 'dub wotan', 'dresser')).toEqual([
      'dark-wood',
    ])
    expect(materialsOf(['dřevo'], 'jasan', 'table')).toEqual(['light-wood'])
  })

  it('fabric, leather, metal, rattan, stone in Czech and Slovak, any case', () => {
    expect(materialsOf(['Látka'], null, 'sofa')).toEqual(['fabric'])
    expect(materialsOf(['kombinace látky a ekokůže'], null, 'sofa')).toEqual([
      'fabric',
      'leather',
    ])
    expect(materialsOf(['ekokoža'], null, 'armchair')).toEqual(['leather'])
    expect(materialsOf(['kov+mdf'], null, 'bookshelf')).toEqual(['metal'])
    expect(materialsOf(['ratan'], null, 'chair')).toEqual(['rattan'])
    expect(materialsOf(['mramor'], 'bílá', 'coffee_table')).toEqual(['stone'])
  })

  it('legs are not the product of soft furniture, but are of a table or a chair', () => {
    expect(
      materialsOf(['látka', 'kovové nožky', 'dřevěné nožky'], 'šedá', 'sofa'),
    ).toEqual(['fabric'])
    expect(
      materialsOf(['MDF', 'kovová podnož'], 'dub sonoma', 'table'),
    ).toEqual(['light-wood', 'metal'])
    expect(materialsOf(['látka', 'kovové nožky'], null, 'chair')).toEqual([
      'fabric',
      'metal',
    ])
  })

  it('boards are wood only in a wood colour', () => {
    expect(materialsOf(['lamino'], 'bílá', 'wardrobe')).toEqual([])
    expect(materialsOf(['Dřevotříska'], 'dub sonoma', 'wardrobe')).toEqual([
      'light-wood',
    ])
  })

  it('chipboard, fibreboard and veneer are not wood in a colour that names none', () => {
    expect(materialsOf(['Dřevotříska'], 'bílá', 'wardrobe')).toEqual([])
    expect(materialsOf(['Drevotrieska'], 'sivá', 'wardrobe')).toEqual([])
    expect(materialsOf(['dřevovláknitá deska'], 'bílá', 'wardrobe')).toEqual([])
    expect(materialsOf(['dýha'], 'bílá', 'wardrobe')).toEqual([])
    expect(materialsOf(['dýha'], 'dub', 'wardrobe')).toEqual(['light-wood'])
  })

  it('bouclé is no beech, an imitation no leather', () => {
    expect(materialsOf(['buklé'], 'bílá', 'sofa')).toEqual(['fabric'])
    expect(materialsOf(['bukové dřevo'], null, 'table')).toEqual(['wood'])
    expect(materialsOf(['imitace dřeva'], null, 'table')).toEqual(['wood'])
    expect(materialsOf(['plast s imitací ratanu'], null, 'chair')).toEqual([
      'rattan',
    ])
    expect(materialsOf(['imitace kůže'], null, 'sofa')).toEqual(['leather'])
  })

  it('a material line with legs in it loses only the legs', () => {
    expect(materialsOf(['látka, kovové nožky'], 'šedá', 'sofa')).toEqual([
      'fabric',
    ])
    expect(materialsOf(['Masivní dřevo, kovové nohy'], 'dub', 'bed')).toEqual([
      'light-wood',
    ])
  })

  it('Slovak legs and Czech small legs are legs too', () => {
    expect(materialsOf(['látka', 'kovové nôžky'], 'sivá', 'sofa')).toEqual([
      'fabric',
    ])
    expect(materialsOf(['látka', 'dřevěné nožičky'], null, 'sofa')).toEqual([
      'fabric',
    ])
  })

  it('plastics, glass, stoneware, fur and unknown words give nothing', () => {
    expect(
      materialsOf(
        ['polypropylén', 'sklo', 'kamenina', 'umělá kožešina', 'majestic'],
        null,
        'chair',
      ),
    ).toEqual([])
  })
})
