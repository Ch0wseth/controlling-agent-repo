import { createHash } from 'node:crypto';
import { lstat, readFile, realpath, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const digest = (value) => createHash('sha256').update(value).digest('hex');

export function validatePlan(plan) {
  if (!plan || typeof plan !== 'object' || Array.isArray(plan) ||
    Object.keys(plan).sort().join(',') !== 'after,beforeHash,path,reason') throw new Error('PLAN_SCHEMA');
  if (plan.path !== 'release-policy.json') throw new Error('PATH_NOT_ALLOWED');
  if (!/^[a-f0-9]{64}$/.test(plan.beforeHash)) throw new Error('BEFORE_HASH_INVALID');
  if (!plan.after || Object.keys(plan.after).sort().join(',') !== 'autoDeploy,requireHumanReview' ||
    plan.after.requireHumanReview !== true || plan.after.autoDeploy !== false) throw new Error('CHANGE_NOT_ALLOWED');
  if (typeof plan.reason !== 'string' || !plan.reason.trim() || plan.reason.length > 500) throw new Error('REASON_INVALID');
  return plan;
}

export function planDigest(plan) {
  validatePlan(plan);
  return digest(JSON.stringify({
    path: plan.path, beforeHash: plan.beforeHash,
    after: { requireHumanReview: true, autoDeploy: false }, reason: plan.reason,
  }));
}

export async function applyApprovedPlan(lab, plan, approval) {
  const expectedDigest = planDigest(plan);
  if (!approval) throw new Error('APPROVAL_REQUIRED');
  if (approval !== expectedDigest) throw new Error('APPROVAL_MISMATCH');
  const path = join(lab, plan.path);
  if ((await lstat(path)).isSymbolicLink() || await realpath(path) !== join(await realpath(lab), plan.path)) {
    throw new Error('LINK_NOT_ALLOWED');
  }
  const before = await readFile(path, 'utf8');
  if (digest(before) !== plan.beforeHash) throw new Error('STALE_PLAN');
  const after = `${JSON.stringify({ requireHumanReview: true, autoDeploy: false }, null, 2)}\n`;
  await writeFile(path, after, 'utf8');
  return { applied: true, approvedDigest: expectedDigest, beforeHash: digest(before), afterHash: digest(after) };
}
