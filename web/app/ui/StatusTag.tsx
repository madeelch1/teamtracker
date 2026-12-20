import { STATUS_WORDS } from '../../core/format.ts'
import type { Status } from '../../core/rules.ts'

export const StatusTag = ({ status }: { status: Status }) => (
  <span className={`status ${status}`}>
    <i aria-hidden="true" />
    {STATUS_WORDS[status]}
  </span>
)
