export const SETLIST_SESSION_ROLES = [
  { id: "keys", label: "건반" },
  { id: "drums", label: "드럼" },
  { id: "bass", label: "베이스" },
  { id: "acousticGuitar", label: "통기타" },
  { id: "electricGuitar", label: "일렉기타" },
  { id: "vocals", label: "보컬" },
] as const;

export const SETLIST_ASSIGNMENT_NAME_LIMIT = 120;

export type SetlistAssignment = "leader" | (typeof SETLIST_SESSION_ROLES)[number]["id"];
export type SetlistAssignments = Partial<Record<SetlistAssignment, string>>;

export function isSetlistAssignment(value: string): value is SetlistAssignment {
  return value === "leader" || SETLIST_SESSION_ROLES.some((role) => role.id === value);
}

export function readSetlistAssignments(value: unknown): SetlistAssignments {
  const assignments: SetlistAssignments = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return assignments;
  for (const [role, name] of Object.entries(value)) {
    if (isSetlistAssignment(role) && typeof name === "string") assignments[role] = name;
  }
  return assignments;
}
