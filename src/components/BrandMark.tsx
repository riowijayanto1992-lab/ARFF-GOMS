export function BrandMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="32" height="32" rx="6" fill="#B91C1C" />
      <path
        d="M18 8L27 12.5V19.2C27 23.9 23.1 27.6 18 29C12.9 27.6 9 23.9 9 19.2V12.5L18 8Z"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M18 12.5L20 18.5H23.5L18 24.5L12.5 18.5H16L18 12.5Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}
