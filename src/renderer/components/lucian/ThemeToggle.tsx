/* Ported from lucian-uxui-prompt 447-theme-mode-toggle (MIT) © 2026 Seokwoooo — monochrome variant */
interface Props {
  dark: boolean
  onChange: (dark: boolean) => void
}

export function ThemeToggle({ dark, onChange }: Props): React.ReactElement {
  return (
    <div className="u447" title={dark ? '切换到浅色模式' : '切换到深色模式'}>
      <div className="u447-scale">
        <button
          type="button"
          className="u447-b"
          role="switch"
          aria-checked={dark}
          aria-label="深色模式"
          onClick={() => onChange(!dark)}
        >
          <span className="u447-sky" />
          <span className="u447-ngt" />
          <span className="u447-halo"><i /><i /><i /></span>
          <svg className="u447-cl" viewBox="0 0 136 68" aria-hidden="true">
            <g>
              <circle cx="34" cy="46" r="18" /><circle cx="58" cy="36" r="20" />
              <circle cx="86" cy="40" r="18" /><circle cx="110" cy="28" r="21" />
              <circle cx="132" cy="40" r="18" />
            </g>
          </svg>
          <span className="u447-th">
            <svg className="u447-ico-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
            <svg className="u447-ico-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          </span>
        </button>
      </div>
    </div>
  )
}
