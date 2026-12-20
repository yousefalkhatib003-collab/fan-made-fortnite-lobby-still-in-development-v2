export function publicAssetUrl(path: string): string {
  const assetPath = path
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

  return `${import.meta.env.BASE_URL}${assetPath}`;
}
