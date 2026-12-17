import { useRef, useState } from 'react'
import { useLocation } from '@tanstack/react-router'
import {
  Download,
  Languages,
  ListChecks,
  MessageSquareWarning,
  MoreHorizontal,
} from 'lucide-react'
import { Button } from '#/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { Popover, PopoverAnchor, PopoverContent } from '#/components/ui/popover'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { PlanPdfMenuItem } from '#/features/planPdf/components/PlanPdfMenuItem'
import { hasSomethingToPrint } from '#/features/planPdf/hasSomethingToPrint'
import { warmUpPlanPdf } from '#/features/planPdf/planPdf'
import { openFeedback } from '#/features/feedback/feedbackDialog'
import { m } from '#/paraglide/messages'
import { getLocale, locales, localizeHref } from '#/paraglide/runtime'
import { GETTING_STARTED_STEPS } from '../gettingStarted'
import { useEditorGettingStarted } from '../useEditorGettingStarted'
import { GettingStarted } from './GettingStarted'
import type { SessionUser } from '#/features/account/session'
import type { ProjectRepository } from '../repository'

const LANGUAGE_NAMES = { en: m.locale_en, cs: m.locale_cs } as const

/**
 * "⋯" in a phone's project bar: getting started (its list opens under the button, as the
 * desktop bar's popover), export, the other language, and the feedback form.
 */
export function PhoneProjectMenu(props: {
  user: SessionUser
  repository: ProjectRepository
  projectId: string
  onExport: () => void
  onExportPdf: () => void
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const start = useEditorGettingStarted(
    props.user,
    props.repository,
    props.projectId,
    () => triggerRef.current?.focus(),
  )
  /** A menu item opens the list: the menu must not take the focus back to its button. */
  const [isOpeningList, setIsOpeningList] = useState(false)
  const pathname = useLocation({ select: (location) => location.pathname })
  const other = locales.find((locale) => locale !== getLocale()) ?? 'en'
  const canPrint = useEditor((state) => hasSomethingToPrint(state.plan))
  const count = GETTING_STARTED_STEPS.length
  return (
    <Popover open={start.isOpen} onOpenChange={start.setOpen}>
      <DropdownMenu onOpenChange={(isOpen) => isOpen && warmUpPlanPdf()}>
        <PopoverAnchor asChild>
          <DropdownMenuTrigger asChild>
            <Button
              ref={triggerRef}
              variant="ghost"
              size="icon-sm"
              aria-label={m.editor_phone_more()}
              title={m.editor_phone_more()}
              data-testid="phone-menu"
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
        </PopoverAnchor>
        <DropdownMenuContent
          align="end"
          collisionPadding={8}
          onCloseAutoFocus={(event) => {
            if (!isOpeningList) return
            event.preventDefault()
            setIsOpeningList(false)
          }}
        >
          {start.isShown && (
            <DropdownMenuItem
              onSelect={() => {
                setIsOpeningList(true)
                start.setOpen(true)
              }}
            >
              <ListChecks />
              {m.getting_started_button({ done: start.ticks.done, count })}
            </DropdownMenuItem>
          )}
          <PlanPdfMenuItem canPrint={canPrint} onSelect={props.onExportPdf} />
          <DropdownMenuItem onSelect={props.onExport}>
            <Download />
            {m.projects_export()}
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <a
              href={localizeHref(pathname, { locale: other })}
              hrefLang={other}
            >
              <Languages />
              <span>
                {m.language_label()}:{' '}
                <span lang={other}>{LANGUAGE_NAMES[other]()}</span>
              </span>
            </a>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => openFeedback({ from: triggerRef.current })}
          >
            <MessageSquareWarning />
            {m.feedback_open()}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <PopoverContent
        align="end"
        collisionPadding={8}
        aria-label={m.getting_started_title()}
        className="w-[min(20rem,calc(100vw-1rem))] rounded-xl border-0 bg-transparent p-0 shadow-lg"
        onClick={start.onContentClick}
        onOpenAutoFocus={start.onOpenAutoFocus}
        onCloseAutoFocus={start.onCloseAutoFocus}
      >
        <GettingStarted
          ticks={start.ticks}
          next={start.next}
          onDismiss={start.hide}
          inEditor={start.inEditor}
        />
      </PopoverContent>
    </Popover>
  )
}
