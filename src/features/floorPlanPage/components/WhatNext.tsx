import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { PageSection } from './PageSection'

/** "Co s hotovým půdorysem", and the one invitation to sign up. */
export function WhatNext() {
  return (
    <>
      <PageSection heading={'Co s hotovým půdorysem'}>
        <p>
          Postavte do něj nábytek ve skutečné velikosti. Plán sám upozorní, když
          se kus nevejde nebo blokuje dveře. Byt si pak prohlédnete ve 3D
          a&nbsp;v&nbsp;katalogu najdete výrobky z&nbsp;e-shopů, které se na
          dané místo vejdou.
        </p>
        <p>
          Plán si uložíte i&nbsp;jako PDF v&nbsp;měřítku, s&nbsp;listem
          a&nbsp;rozměry pro každou místnost.
        </p>
      </PageSection>
      <div className="bg-accent flex flex-col items-start gap-3 rounded-xl p-6">
        <h2 className="text-2xl font-semibold tracking-tight">
          Nakreslete si svůj byt
        </h2>
        <p>
          Stačí plocha ze smlouvy. Zbytek doplníte, až budete mít klíče
          a&nbsp;metr.
        </p>
        <Button asChild>
          <Link
            to="/account"
            search={{ mode: 'sign-up', next: '/projects/new' }}
          >
            Založit účet zdarma
          </Link>
        </Button>
        <p className="text-sm">
          Nejdřív se chcete podívat?{' '}
          <Link
            to="/"
            className="text-primary focus-visible:ring-ring rounded-sm underline underline-offset-4 outline-none focus-visible:ring-2"
          >
            Jak moveinly funguje
          </Link>
        </p>
      </div>
    </>
  )
}
