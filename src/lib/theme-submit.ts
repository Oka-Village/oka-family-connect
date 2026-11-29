export function themeSubmitAction(title: string, exists: boolean): "save" | "clear" | "disabled" {
  if (title.trim()) return "save";
  return exists ? "clear" : "disabled";
}