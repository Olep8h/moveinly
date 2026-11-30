import { useQuery } from '@tanstack/react-query'
import { partnerLink } from '#/lib/partnerLinks'
import { partnerTemplatesFn } from './partnerTemplates'

/**
 * The link to show for a product's address: through the shop's partner program when there is
 * one (`partner`: mark it so). The plain address until the templates have come, or when they cannot.
 */
export function usePartnerLink(
  url: string | undefined,
): { href: string; partner: boolean } | null {
  const { data: templates } = useQuery({
    queryKey: ['partner-templates'],
    queryFn: () => partnerTemplatesFn(),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  })
  if (url === undefined) return null
  return partnerLink(url, templates ?? {})
}
