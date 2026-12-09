import { TemplateSelectionPage } from '@/components/create/template-selection-page'
import { EVENT_TYPE_GRID_ORDER, isEventType } from '@/domain/event-types'

interface CreatePageProps {
  searchParams: Promise<{ type?: string | string[] }>
}

export default async function CreatePage({ searchParams }: CreatePageProps) {
  const params = await searchParams
  const requestedType = Array.isArray(params.type) ? params.type[0] : params.type
  const initialEventType = isEventType(requestedType) ? requestedType : EVENT_TYPE_GRID_ORDER[0]

  return <TemplateSelectionPage initialEventType={initialEventType} />
}
