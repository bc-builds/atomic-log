export function esMasNueva(a: string, b: string): boolean {
  const [x, y] = [a, b].map(v => v.split('.').map(n => Number(n) || 0));
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

/** De la última versión publicada en GitHub, el APK si es más nuevo que lo que hay puesto. */
export function apkNuevo(ultima: any, puesta: string): { version: string; url: string } | null {
  const version = String(ultima?.tag_name ?? '').replace(/^v/, '');
  const url = (ultima?.assets ?? []).find((x: any) => String(x.name).endsWith('.apk'))?.browser_download_url;
  return url?.startsWith('https://github.com/') && esMasNueva(version, puesta) ? { version, url } : null;
}

/** El SHA-256 que GitHub publica de un archivo de la versión, o nada si no lo da. */
export function sumaDe(publicada: any, archivo: string): string | null {
  const d = (publicada?.assets ?? []).find((x: any) => x.name === archivo)?.digest;
  return /^sha256:[0-9a-f]{64}$/.test(d ?? '') ? d.slice(7) : null;
}
