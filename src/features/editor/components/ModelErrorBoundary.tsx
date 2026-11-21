import { Component } from 'react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import type { ReactNode } from 'react'

/**
 * Keeps a failure of the 3D view (its code could not be fetched, the graphics card refused)
 * from taking the editor down with it: the plan is one click away.
 */
export class ModelErrorBoundary extends Component<
  { onBack: () => void; children: ReactNode },
  { hasFailed: boolean }
> {
  state = { hasFailed: false }

  static getDerivedStateFromError() {
    return { hasFailed: true }
  }

  render() {
    if (!this.state.hasFailed) return this.props.children
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
        <p role="alert" className="text-muted-foreground text-pretty">
          {m.view3d_failed()}
        </p>
        <Button variant="secondary" onClick={this.props.onBack}>
          {m.view3d_back()}
        </Button>
      </div>
    )
  }
}
