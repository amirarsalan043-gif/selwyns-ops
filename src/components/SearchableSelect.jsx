import { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown, X, Check } from 'lucide-react';

export default function SearchableSelect({
  value,
  onChange,
  options = [], // [{ value, label, sublabel? }]
  placeholder = 'Select...',
  searchPlaceholder = 'Type to search...',
  dark = false,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  const selected = options.find((o) => o.value === value) || null;

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filtered = options.filter((o) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      o.label.toLowerCase().includes(q) ||
      (o.sublabel && o.sublabel.toLowerCase().includes(q))
    );
  });

  const pick = (val) => {
    onChange(val);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-1.5 text-left ${
          disabled ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'
        } ${
          dark
            ? `bg-navy-800 ${disabled ? '' : 'hover:bg-navy-700'} text-white rounded-lg px-2.5 h-7 text-xs font-bold min-w-[130px] ring-1 ring-navy-900/40 ${
                open ? 'ring-2 ring-blue-400/60' : ''
              }`
            : `px-3 h-9 rounded-lg border bg-white text-[12.5px] font-semibold text-slate-900 ${
                open
                  ? 'border-blue-500 ring-[3px] ring-blue-500/15'
                  : disabled
                  ? 'border-slate-200/80 bg-slate-50/70'
                  : 'border-slate-200 hover:border-slate-300'
              }`
        }`}
      >
        <span className={`truncate ${!selected && !dark ? 'text-slate-400 font-medium' : ''}`}>
          {selected ? selected.label : placeholder}
        </span>
        <span className="flex items-center gap-0.5 shrink-0">
          {selected && !dark && !disabled && (
            <span
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              title="Clear"
              className="p-0.5 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''} ${
              dark ? 'text-sky-300' : 'text-slate-400'
            }`}
          />
        </span>
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1.5 z-50 w-full min-w-[230px] bg-white rounded-xl ring-1 ring-slate-900/[0.08] shadow-pop overflow-hidden text-slate-900 animate-pop-in origin-top">
          <div className="p-2 border-b border-slate-100">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (filtered.length > 0) pick(filtered[0].value);
                  } else if (e.key === 'Escape') {
                    setOpen(false);
                  }
                }}
                placeholder={searchPlaceholder}
                className="w-full pl-8 pr-2.5 h-8 text-[12.5px] bg-slate-50 border border-transparent rounded-lg outline-none focus:bg-white focus:border-blue-500"
              />
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-5 text-center text-[12px] text-slate-400">
                No matches found
              </div>
            ) : (
              filtered.map((opt) => {
                const active = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => pick(opt.value)}
                    className={`w-full px-2.5 py-2 rounded-lg text-left text-[12.5px] flex items-center justify-between gap-2 cursor-pointer ${
                      active
                        ? 'bg-blue-50 text-blue-950 font-semibold'
                        : 'hover:bg-slate-50 text-slate-800 font-medium'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{opt.label}</div>
                      {opt.sublabel && (
                        <div className="text-[11px] text-slate-400 font-normal truncate mt-0.5">
                          {opt.sublabel}
                        </div>
                      )}
                    </div>
                    {active && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
