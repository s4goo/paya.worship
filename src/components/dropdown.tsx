"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type DropdownOption = {
  value: string;
  label: string;
  detail?: string;
  group?: string;
  badge?: { label: string; tone: "neutral" | "accent" };
};

type DropdownProps = {
  label: string;
  labelAction?: ReactNode;
  hideLabel?: boolean;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  options: readonly DropdownOption[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
};

function OptionText({ option }: { option: DropdownOption }) {
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate" title={option.label}>{option.label}</span>
        {option.detail && <span className="block truncate text-xs text-muted" title={option.detail}>{option.detail}</span>}
      </span>
      {option.badge && (
        <span className="dropdown-badge" data-tone={option.badge.tone}>{option.badge.label}</span>
      )}
    </>
  );
}

export function Dropdown({
  label, labelAction, hideLabel, name, value, defaultValue = "", onChange, options,
  placeholder = "선택해 주세요", required, disabled, className = "",
}: DropdownProps) {
  const id = useId();
  const listId = `${id}-options`;
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [localValue, setLocalValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const search = useRef({ text: "", time: 0 });
  const selected = options.findIndex((option) => option.value === (value ?? localValue));
  const unavailable = disabled || options.length === 0;
  const expanded = open && !unavailable;
  const groups = new Map<string, { option: DropdownOption; index: number }[]>();
  options.forEach((option, index) => {
    const group = option.group ?? "";
    const entries = groups.get(group) ?? [];
    entries.push({ option, index });
    groups.set(group, entries);
  });

  function positionList() {
    const anchor = trigger.current;
    const popup = list.current;
    if (!anchor || !popup) return;
    const rect = anchor.getBoundingClientRect();
    const viewport = window.visualViewport;
    const bottom = (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight);
    const above = rect.top - (viewport?.offsetTop ?? 0) - 12;
    const below = bottom - rect.bottom - 12;
    const upwards = below < 260 && above > below;
    popup.dataset.side = upwards ? "above" : "below";
    popup.style.setProperty("--dropdown-edge", `${upwards ? rect.top - 4 : rect.bottom + 4}px`);
    popup.style.setProperty("--dropdown-left", `${rect.left}px`);
    popup.style.setProperty("--dropdown-width", `${rect.width}px`);
    popup.style.maxHeight = `${Math.max(0, Math.min(320, upwards ? above : below))}px`;
  }

  function close() {
    const popup = list.current;
    if (popup?.hidePopover && popup.matches(":popover-open")) popup.hidePopover();
    setOpen(false);
    search.current = { text: "", time: 0 };
  }

  function show(index = Math.max(selected, 0)) {
    positionList();
    list.current?.showPopover?.();
    setActive(index);
    setOpen(true);
  }

  function choose(index: number) {
    const option = options[index];
    close();
    if (!option || index === selected) return;
    if (value === undefined) setLocalValue(option.value);
    onChange?.(option.value);
  }

  useEffect(() => {
    if (!expanded) return;
    function dismiss(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) close();
    }
    const viewport = window.visualViewport;
    document.addEventListener("pointerdown", dismiss);
    window.addEventListener("scroll", positionList, true);
    window.addEventListener("resize", positionList);
    viewport?.addEventListener("resize", positionList);
    viewport?.addEventListener("scroll", positionList);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("scroll", positionList, true);
      window.removeEventListener("resize", positionList);
      viewport?.removeEventListener("resize", positionList);
      viewport?.removeEventListener("scroll", positionList);
    };
  }, [expanded]);

  useEffect(() => {
    const popup = list.current;
    if (!expanded || !popup) return;
    const option = document.getElementById(`${listId}-${active}`);
    if (!option) return;
    const item = option.getBoundingClientRect();
    const bounds = popup.getBoundingClientRect();
    if (item.top < bounds.top) popup.scrollTop -= bounds.top - item.top;
    else if (item.bottom > bounds.bottom) popup.scrollTop += item.bottom - bounds.bottom;
  }, [active, expanded, listId]);

  useEffect(() => {
    const form = trigger.current?.form;
    if (value !== undefined || !form) return;
    function reset() {
      setLocalValue(defaultValue);
      close();
    }
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [defaultValue, value]);

  function handleKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Tab") {
      if (expanded) choose(active);
      return;
    }
    if (event.key === "Escape" && expanded) {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Enter" || event.key === " ") {
        if (expanded) choose(active);
        else show();
        return;
      }
      let index = Math.max(selected, 0);
      if (event.key === "Home") index = 0;
      else if (event.key === "End") index = options.length - 1;
      else if (expanded) index = Math.max(0, Math.min(options.length - 1, active + (event.key === "ArrowDown" ? 1 : -1)));
      else if (event.key === "ArrowUp" && selected < 0) index = options.length - 1;
      if (expanded) setActive(index);
      else show(index);
      return;
    }
    if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
    const now = Date.now();
    const key = event.key.toLocaleLowerCase();
    const prefix = now - search.current.time < 700 ? search.current.text : "";
    const text = prefix === key ? key : prefix + key;
    search.current = { text, time: now };
    const start = text.length === 1 ? (expanded ? active : selected) + 1 : Math.max(0, active);
    for (let offset = 0; offset < options.length; offset++) {
      const index = (start + offset) % options.length;
      if (!options[index].label.toLocaleLowerCase().startsWith(text)) continue;
      event.preventDefault();
      if (expanded) setActive(index);
      else show(index);
      break;
    }
  }

  return (
    <div ref={root} className={`dropdown ${className}`}>
      {!hideLabel && (
        <div className="mb-1 flex items-center gap-1">
          <label htmlFor={id} className="text-sm text-muted">{label}</label>
          {labelAction}
        </div>
      )}
      {name && <input type="hidden" name={name} value={value ?? localValue} disabled={disabled} />}
      <button
        ref={trigger}
        id={id}
        type="button"
        role="combobox"
        aria-label={hideLabel ? label : undefined}
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={expanded ? `${listId}-${active}` : undefined}
        aria-required={required || undefined}
        disabled={unavailable}
        className="field dropdown-trigger"
        onClick={() => expanded ? close() : show()}
        onKeyDown={handleKey}
        onBlur={(event) => {
          if (expanded && event.relatedTarget && !root.current?.contains(event.relatedTarget)) close();
        }}
      >
        {selected >= 0 ? <OptionText option={options[selected]} /> : <span className="min-w-0 flex-1 text-muted">{placeholder}</span>}
        <span className="dropdown-chevron" aria-hidden="true" />
      </button>
      <div ref={list} id={listId} role="listbox" aria-label={label} popover="manual" className="dropdown-list" data-open={expanded}>
        {expanded && Array.from(groups, ([group, entries]) => (
          <div key={group} role={group ? "group" : "presentation"} aria-label={group || undefined}>
            {group && <div className="dropdown-group" aria-hidden="true">{group}</div>}
            {entries.map(({ option, index }) => (
              <div
                key={option.value}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={selected === index}
                data-active={active === index}
                className="dropdown-option"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(index)}
              >
                <OptionText option={option} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
