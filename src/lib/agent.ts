import { createAgent, registerTools } from '@ui-sdk/react/agent'
import { confirmAgentStep } from '../components/Confirm'

// Steps on `data-agent-confirm` elements, like deleting, wait for the person to allow them.
export const agent = createAgent({
  allow: (step) =>
    step.confirm
      ? confirmAgentStep({
          title: 'Allow the assistant to do this?',
          description: step.confirm,
          confirmLabel: 'Allow',
          cancelLabel: "Don't allow",
        })
      : true,
})

export function connectBrowserAgent() {
  // The bridge's `allow` already asks the person, so don't ask twice.
  return registerTools(agent, { allow: () => true })
}
