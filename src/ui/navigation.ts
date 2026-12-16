export interface NavDestination {
  readonly label: string;
  readonly href: string;
}

export const BRAND_LINK: NavDestination = {
  label: "Go por dentro",
  href: "/",
};

export const NAV_ACCESSIBLE_LABEL = "Navegación principal";

export const NAV_DESTINATIONS: readonly NavDestination[] = [
  { label: "Temario", href: "/#temario" },
  { label: "Laboratorios", href: "/laboratorios/" },
  { label: "Diagnóstico", href: "/diagnostico/" },
];

export function normalizePathname(path: string): string {
  const withoutQueryOrHash = path.trim().replace(/[?#].*/, "");
  const withLeadingSlash = withoutQueryOrHash.startsWith("/")
    ? withoutQueryOrHash
    : `/${withoutQueryOrHash}`;
  const collapsed = withLeadingSlash.replace(/\/{2,}/g, "/");
  if (collapsed.length > 1 && collapsed.endsWith("/")) {
    return collapsed.slice(0, -1);
  }
  return collapsed;
}

export function isNavDestinationCurrent(
  currentPath: string,
  destinationHref: string
): boolean {
  if (destinationHref.includes("#")) {
    return false;
  }
  return normalizePathname(currentPath) === normalizePathname(destinationHref);
}
