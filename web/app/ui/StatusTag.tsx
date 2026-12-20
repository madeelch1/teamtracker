import type { Status } from '../../core/rules.ts'

const WORDS: Record<Status, string> = { on_duty: 'On duty', on_break: 'On a break', no_signal: 'No signal', off_duty: 'Off duty' }

export const StatusTag = ({ status }: { status: Status }) => (
  <span className={`status ${status}`}>
    <i aria-hidden="true" />
    {WORDS[status]}
  </span>
)
