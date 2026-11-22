import { readFileSync } from 'node:fs';

export function loadCliSettings(file) {
  let text;
  try { text = readFileSync(file, 'utf8'); } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }
  const value = JSON.parse(text.replace(/^\uFEFF/, ''));
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('CLI settings must be an object.');
  return value;
}

export function mergeRuntimePermissions(settings, grants) {
  const permissions = settings.permissions ?? {};
  if (!permissions || typeof permissions !== 'object' || Array.isArray(permissions)) throw new Error('CLI permissions must be an object.');
  for (const key of ['allow', 'deny', 'ask']) {
    if (permissions[key] !== undefined && (!Array.isArray(permissions[key]) || permissions[key].some(rule => typeof rule !== 'string'))) {
      throw new Error('CLI permission lists must contain strings.');
    }
  }
  return { toolPermission: 'proceed-in-sandbox', permissions: {
    ...permissions,
    allow: [...new Set([...(permissions.allow ?? []), ...grants])],
  } };
}
