import type { IncomingMessage, ServerResponse } from 'http';
import app from '../server/app';

export default function handler(
  req: IncomingMessage & { url?: string },
  res: ServerResponse
) {
  const currentUrl = req.url || '/';
  if (currentUrl.startsWith('/api?')) {
    try {
      const parsed = new URL(currentUrl, 'http://localhost');
      const route = parsed.searchParams.get('__route');
      if (route !== null) {
        parsed.searchParams.delete('__route');
        const remainingQs = parsed.searchParams.toString();
        const cleanRoute = route.replace(/^\/+/, '');
        req.url = `/api/${cleanRoute}${remainingQs ? `?${remainingQs}` : ''}`;
      }
    } catch {
      // Preserve original req.url if URL parsing fails
    }
  }
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
