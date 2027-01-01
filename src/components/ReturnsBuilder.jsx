import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { RETURN_CODES, RETURN_APPLIANCES } from '../data/initialData';

export default function ReturnsBuilder({ items = [], onChange, compact = false }) {
  const [qty, setQty] = useState(1);
  const [code, setCode] = useState('F');
  const [appliance, setAppliance] = useState(RETURN_APPLIANCES[0].name);
  const [size, setSize] = useState(RETURN_APPLIANCES[0].sizes[0] || '');
  const [customText, setCustomText] = useState('');

  const selectedMeta =
    RETURN_APPLIANCES.find((a) => a.name === appliance) || RETURN_APPLIANCES[0];

  const handleApplianceChange = (nextName) => {
    setAppliance(nextName);
    const meta = RETURN_APPLIANCES.find((a) => a.name === nextName);
    setSize(meta?.sizes?.[0] || '');
  };

  const handleAdd = () => {
    const itemLabel =
      appliance === 'OTHER'
        ? customText.trim().toUpperCase() || 'OTHER ITEM'
        : appliance;

    const newItem = {
      id: `ret-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      qty: Math.max(1, Number(qty) || 1),
      code,
      item: itemLabel,
      size: appliance === 'OTHER' ? '' : size,
    };
    onChange([...items, newItem]);
    setQty(1);
    setCustomText('');
  };

  const handleRemove = (id) => {
    onChange(items.filter((i) => i.id !== id));
  };

  return (
    <div className="space-y-2 text-left">
      {/* Picker Controls */}
      <div className={compact ? 'space-y-1.5' : 'grid grid-cols-12 gap-1.5'}>
        <div className={compact ? 'flex gap-1' : 'col-span-5 flex gap-1.5'}>
          <input
            type="number"
            min="1"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            title="Quantity"
            className="w-12 border border-slate-200 rounded-lg px-1.5 py-1.5 text-center font-bold bg-white text-slate-900 text-xs"
          />
          <select
            value={code}
            onChange={(e) => setCode(e.target.value)}
            title="Return Code"
            className="flex-1 border border-slate-200 rounded-lg px-1.5 py-1.5 font-bold bg-white text-slate-900 text-xs"
          >
            {RETURN_CODES.map((c) => (
              <option key={c.code} value={c.code}>
                {compact ? c.code : c.label}
              </option>
            ))}
          </select>
        </div>

        <div className={compact ? 'flex gap-1' : 'col-span-7 flex gap-1.5'}>
          <select
            value={appliance}
            onChange={(e) => handleApplianceChange(e.target.value)}
            className="flex-1 border border-slate-200 rounded-lg px-2 py-1.5 font-bold bg-white text-slate-900 text-xs min-w-0"
          >
            {RETURN_APPLIANCES.map((a) => (
              <option key={a.name} value={a.name}>
                {a.name}
              </option>
            ))}
          </select>

          {selectedMeta.sizes.length > 0 ? (
            <select
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className="flex-1 border border-slate-200 rounded-lg px-2 py-1.5 font-semibold bg-white text-slate-800 text-xs min-w-0"
            >
              <option value="">No size</option>
              {selectedMeta.sizes.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="Specify item..."
              className="flex-1 border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-slate-900 text-xs min-w-0"
            />
          )}

          <button
            type="button"
            onClick={handleAdd}
            className="px-2.5 py-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 shadow-sm shadow-navy-900/15 text-white font-bold inline-flex items-center justify-center shrink-0 cursor-pointer"
            title="Add return item"
          >
            <Plus className="w-3.5 h-3.5 text-sky-300" />
          </button>
        </div>
      </div>

      {/* Added Returns Chips */}
      {items.length === 0 ? (
        <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-[11px]">
          ✅ CLEAN SHEET {compact ? '' : '— Select an appliance & click + to add return(s)'}
        </div>
      ) : (
        <div className="space-y-1">
          {items.map((it) => (
            <div
              key={it.id}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-900 font-bold text-[11px]"
            >
              <span className="truncate">
                {it.qty} X {it.code} {it.item}
                {it.size ? ` (${it.size.toUpperCase()})` : ''}
              </span>
              <button
                type="button"
                onClick={() => handleRemove(it.id)}
                className="text-red-500 hover:text-red-700 shrink-0 cursor-pointer"
                title="Remove return"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
