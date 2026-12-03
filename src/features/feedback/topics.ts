// The feedback form's topics as it shows them: the order is the server's (`FEEDBACK_TOPICS`),
// each with its icon, its card's text and what the message field asks for it.
import { Bug, CircleHelp, Globe, MessageSquare, Sofa } from 'lucide-react'
import { FEEDBACK_TOPICS } from '#/server/feedback/schema'
import { m } from '#/paraglide/messages'
import type { LucideIcon } from 'lucide-react'
import type { Topic } from '#/server/feedback/schema'

export interface TopicView {
  id: Topic
  icon: LucideIcon
  label: () => string
  /** The message field's label for this topic. */
  question: () => string
  /** The message field's placeholder for this topic. */
  example: () => string
}

const VIEWS: Record<Topic, Omit<TopicView, 'id'>> = {
  country: {
    icon: Globe,
    label: m.feedback_topic_country,
    question: m.feedback_message_country,
    example: m.feedback_message_country_hint,
  },
  kind: {
    icon: Sofa,
    label: m.feedback_topic_kind,
    question: m.feedback_message_kind,
    example: m.feedback_message_kind_hint,
  },
  how: {
    icon: CircleHelp,
    label: m.feedback_topic_how,
    question: m.feedback_message_how,
    example: m.feedback_message_how_hint,
  },
  bug: {
    icon: Bug,
    label: m.feedback_topic_bug,
    question: m.feedback_message_bug,
    example: m.feedback_message_bug_hint,
  },
  other: {
    icon: MessageSquare,
    label: m.feedback_topic_other,
    question: m.feedback_message_other,
    example: m.feedback_message_other_hint,
  },
}

export const TOPICS: readonly TopicView[] = FEEDBACK_TOPICS.map((id) => ({
  id,
  ...VIEWS[id],
}))

/** The view of a topic; with none picked yet, the message field asks as for "Something else". */
export const topicView = (topic: Topic | null): TopicView =>
  TOPICS.find((view) => view.id === (topic ?? 'other')) ?? TOPICS[4]
