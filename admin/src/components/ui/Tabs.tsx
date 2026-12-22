export interface TabOption<T extends string> {
  value: T;
  label: string;
  count?: number;
  tone?: 'default' | 'warning' | 'danger';
}

export interface TabsProps<T extends string> {
  options: readonly TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}

export function Tabs<T extends string>({ options, value, onChange, ariaLabel }: TabsProps<T>) {
  return (
    <div className="ui-tabs" role="tablist" aria-label={ariaLabel}>
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={selected}
            className={`ui-tab ${selected ? 'is-active' : ''}`}
            onClick={() => onChange(opt.value)}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span
                className={`ui-tab-count ${
                  opt.tone === 'warning' || opt.tone === 'danger' ? `ui-tab-count--${opt.tone}` : ''
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
