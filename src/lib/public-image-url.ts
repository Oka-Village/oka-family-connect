/** External images are displayed or redirected to, never fetched by our server. */
export function externalImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  try {
    const url = new URL(path);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function isStoredDisplayImage(path: string): boolean {
  return !path.includes(":") && !path.includes("\\") && !path.includes("%")
    && path.split("/").every((part) => !!part && part !== ".." && part !== "." && part !== "originals");
}