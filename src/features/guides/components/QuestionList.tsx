import { Disclosure } from '#/components/disclosure/Disclosure'
import { PageSection } from './PageSection'

/** "Časté otázky": the questions to look through, each with its answer folded under it. */
export function QuestionList(props: {
  questions: ReadonlyArray<readonly [question: string, answer: string]>
}) {
  return (
    <PageSection heading="Časté otázky">
      <div className="divide-y border-y">
        {props.questions.map(([question, answer]) => (
          <Disclosure key={question} label={question}>
            <p>{answer}</p>
          </Disclosure>
        ))}
      </div>
    </PageSection>
  )
}
