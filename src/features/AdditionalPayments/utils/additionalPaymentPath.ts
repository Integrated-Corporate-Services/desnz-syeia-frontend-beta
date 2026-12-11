export interface RequestPath {
  base: string;
  suffix: string;
}

export function splitRequestPath(pathname: string, requestId: string): RequestPath {
  const segments = pathname.split('/');
  const index = requestId ? segments.findIndex((segment) => segment.toLowerCase() === requestId.toLowerCase()) : -1;
  if (index === -1) {
    return { base: pathname.replace(/\/+$/, ''), suffix: '' };
  }
  const base = segments.slice(0, index + 1).join('/');
  return { base, suffix: pathname.slice(base.length) };
}

export function requestStepPath(pathname: string, requestId: string, step: string): string {
  return `${splitRequestPath(pathname, requestId).base}${step}`;
}
