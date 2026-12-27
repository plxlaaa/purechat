export function Logo({ size = 24 }: { size?: number }): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <defs>
        <linearGradient id="pc-logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7B61FF" />
          <stop offset="0.55" stopColor="#3D8BFF" />
          <stop offset="1" stopColor="#1FB89A" />
        </linearGradient>
      </defs>
      <rect x="16" y="16" width="480" height="480" rx="120" fill="url(#pc-logo-g)" />
      <path d="M136 176c0-26.5 21.5-48 48-48h144c26.5 0 48 21.5 48 48v96c0 26.5-21.5 48-48 48h-88l-62 52c-10.4 8.7-26 1.3-26-12.3V320h-16c-26.5 0-48-21.5-48-48v-96z" fill="#FFFFFF" fillOpacity="0.96" />
      <path d="M256 168l14.7 37.3L308 220l-37.3 14.7L256 272l-14.7-37.3L204 220l37.3-14.7z" fill="url(#pc-logo-g)" />
      <circle cx="316" cy="268" r="10" fill="#3D8BFF" />
    </svg>
  )
}
