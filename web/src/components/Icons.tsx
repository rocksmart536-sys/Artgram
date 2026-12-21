import type { ReactNode } from 'react'

const I = ({ children, size = 22 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
type P = { size?: number }

export const HomeIcon = ({ size }: P) => <I size={size}><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></I>
export const HubIcon = ({ size }: P) => <I size={size}><rect x="3" y="4" width="18" height="6" rx="2" /><rect x="3" y="13" width="11" height="7" rx="2" /><path d="M18 14v6M15 17h6" /></I>
export const ReadIcon = ({ size }: P) => <I size={size}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" /><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20" /></I>
export const TutoIcon = ({ size }: P) => <I size={size}><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M10 9.5v5l4.5-2.5z" /></I>
export const ProfileIcon = ({ size }: P) => <I size={size}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></I>
export const PlusIcon = ({ size }: P) => <I size={size}><path d="M12 5v14M5 12h14" /></I>
export const GearIcon = ({ size }: P) => <I size={size}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></I>
export const BellIcon = ({ size }: P) => <I size={size}><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></I>
export const ChevronIcon = () => <I size={18}><path d="M9 6l6 6-6 6" /></I>
export const BackArrow = () => <I><path d="M15 6l-6 6 6 6" /></I>
export const CloseIcon = () => <I><path d="M6 6l12 12M18 6L6 18" /></I>
export const VolumeIcon = () => <I size={20}><path d="M11 5 6 9H3v6h3l5 4z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /></I>
export const BookIcon = () => <I size={20}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" /></I>
export const PaletteIcon = () => <I size={20}><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.8 1.7-1.7 0-.5-.2-.8-.4-1.2-.3-.4-.3-.8-.3-1.1 0-.9.7-1.5 1.6-1.5H17a4 4 0 0 0 4-4c0-4.4-4-8.5-9-8.5z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10" cy="7" r="1" /><circle cx="15" cy="7" r="1" /></I>
export const UserIcon2 = () => <I size={20}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></I>
export const ShieldIcon = () => <I size={20}><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /></I>
export const HelpIcon = () => <I size={20}><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.6 2.6 0 1 1 3.7 2.4c-.8.4-1.2 1-1.2 1.8" /><circle cx="12" cy="17" r=".5" /></I>
export const InfoIcon = () => <I size={20}><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><circle cx="12" cy="8" r=".5" /></I>
export const MailIcon = () => <I size={20}><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m3.5 7 8.5 6 8.5-6" /></I>
export const HeartIcon = () => <I size={20}><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" /></I>
export const CommentIcon = () => <I size={20}><path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4A8 8 0 1 1 20 12z" /></I>
export const PersonPlusIcon = () => <I size={20}><circle cx="10" cy="8" r="4" /><path d="M2.5 20a7.5 7.5 0 0 1 15 0M19 8v6M16 11h6" /></I>
export const PenIcon = () => <I size={20}><path d="M4 20l4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11z" /></I>
export const PlayIcon = () => <I size={20}><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M10 9.5v5l4.5-2.5z" /></I>
export const GlobeIcon = () => <I size={20}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.7 3.9 5.7 3.9 9s-1.3 6.3-3.9 9c-2.6-2.7-3.9-5.7-3.9-9S9.4 5.7 12 3z" /></I>
