export function SheetKeyBar({
  keys,
  selected,
  onSelect,
}: {
  keys: string[];
  selected: string;
  onSelect: (key: string) => void;
}) {
  if (!keys.some(Boolean)) return null;
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="악보 키">
      {keys.map((key) => {
        const active = key === selected;
        return (
          <button
            key={key || "none"}
            type="button"
            aria-pressed={active}
            className={`inline-flex min-h-9 items-center rounded-sm border px-3 text-sm font-semibold ${
              active ? "border-ink bg-ink text-white" : "border-line bg-sheet text-ink hover:bg-wash"
            }`}
            onClick={() => onSelect(key)}
          >
            {key || "키 없음"}
          </button>
        );
      })}
    </div>
  );
}
