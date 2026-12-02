import { Dropdown, type DropdownOption } from "@/components/dropdown";
import { MAJOR_KEYS, MINOR_KEYS } from "@/lib/transpose";

const keyOptions: DropdownOption[] = [
  ...MAJOR_KEYS.map((key) => ({ value: key, label: key, group: "장조" })),
  ...MINOR_KEYS.map((key) => ({ value: key, label: key, group: "단조" })),
];

export function KeyField({
  defaultValue = "G", placeholder = "키 선택", ...props
}: Omit<Parameters<typeof Dropdown>[0], "options">) {
  const current = props.value ?? defaultValue;
  const options = current && !keyOptions.some(({ value }) => value === current)
    ? [{ value: current, label: current }, ...keyOptions]
    : keyOptions;
  return <Dropdown {...props} defaultValue={defaultValue} placeholder={placeholder} options={options} />;
}
