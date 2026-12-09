interface IconProps {
  className?: string;
}

export function SearchIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
      className={className}
    >
      <circle cx="8.75" cy="8.75" r="5.75" />
      <path d="M13 13l4 4" strokeLinecap="square" />
    </svg>
  );
}

export function LinkIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
      className={className}
    >
      <path d="M8.5 11.5l3-3" strokeLinecap="square" />
      <path d="M11 6.5l1.8-1.8a3 3 0 114.2 4.2L15.2 10.7" strokeLinecap="square" />
      <path d="M9 13.5l-1.8 1.8a3 3 0 11-4.2-4.2l1.8-1.8" strokeLinecap="square" />
    </svg>
  );
}

export function ExternalArrowIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
      className={className}
    >
      <path d="M6 14L14 6" strokeLinecap="square" />
      <path d="M7.5 6H14v6.5" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  );
}

export function AlertIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
      className={className}
    >
      <path d="M10 3L18 17H2L10 3Z" strokeLinejoin="miter" />
      <path d="M10 8.2v4" strokeLinecap="square" />
      <rect x="9.3" y="13.8" width="1.4" height="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function CheckIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
      className={className}
    >
      <path d="M4 10.5l4 4L16 6" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  );
}

export function HistoryIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
      className={className}
    >
      <circle cx="10" cy="10" r="6.75" />
      <path d="M10 6.5V10l2.5 1.8" strokeLinecap="square" />
    </svg>
  );
}

export function CloseIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
      className={className}
    >
      <path d="M5 5l10 10M15 5L5 15" strokeLinecap="square" />
    </svg>
  );
}

export function MenuIcon({ className = "w-5 h-5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
      className={className}
    >
      <path d="M3 5.5h14M3 10h14M3 14.5h14" strokeLinecap="square" />
    </svg>
  );
}

export function ChevronLeftIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.5 4.5L7 10l5.5 5.5" strokeLinecap="square" />
    </svg>
  );
}

export function ChevronRightIcon({ className = "w-4 h-4" }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
      className={className}
    >
      <path d="M7.5 4.5L13 10l-5.5 5.5" strokeLinecap="square" />
    </svg>
  );
}
