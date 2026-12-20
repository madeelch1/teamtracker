/** A T made of three riders joined by one road. The bright point is live. */
export const Logo = ({ size = 32 }: { size?: number }) => (
  <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" rx="15" fill="#0B7A43" />
    <path d="M17 22H47M32 22V46" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" />
    <circle cx="17" cy="22" r="5.6" fill="#0B7A43" stroke="#fff" strokeWidth="4.4" />
    <circle cx="32" cy="47" r="6.6" fill="#fff" />
    <circle cx="47" cy="22" r="8.2" fill="#6EF0AE" stroke="#0B7A43" strokeWidth="2.6" />
  </svg>
)

export const Brand = ({ size }: { size?: number }) => <span className="brand"><Logo size={size} />Team Tracker</span>
