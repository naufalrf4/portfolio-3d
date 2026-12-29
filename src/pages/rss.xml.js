import { savedArticles } from '../features/portfolio/editorial.js';
import { rssResponse } from '../server/publications.js';

export const prerender = true;
export function GET() {
  return rssResponse(savedArticles);
}
