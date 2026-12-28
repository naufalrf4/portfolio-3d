import { pageName } from '../shared/metrics.js';
import { send, session } from '../services/api.js';

export async function record(path, action) {
  const page = pageName(path);
  if (!page || navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true) return;
  if ((await session()).live) await send('/analytics', { page, action }).catch(() => {});
}
