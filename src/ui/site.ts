export const SITE_BRAND = "Go por dentro";
export const SITE_LANG = "es";
export const SKIP_LINK_TARGET = "#contenido";
export const SKIP_LINK_LABEL = "Saltar al contenido principal";
export const DEFAULT_DESCRIPTION =
  "Explora la concurrencia, la memoria y el runtime con ejemplos de Go.";

export function formatPageTitle(pageTitle?: string): string {
  const normalized = pageTitle?.trim() ?? "";
  if (normalized === "" || normalized === SITE_BRAND) {
    return SITE_BRAND;
  }
  return `${normalized} · ${SITE_BRAND}`;
}

export function resolveDescription(description?: string): string {
  const normalized = description?.trim() ?? "";
  return normalized === "" ? DEFAULT_DESCRIPTION : normalized;
}
