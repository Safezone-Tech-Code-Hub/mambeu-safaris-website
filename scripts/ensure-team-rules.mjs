#!/usr/bin/env node
/**
 * Apply the staff (team) API rules only, leaving the collection's fields untouched.
 * Needed once so dashboard admins can add and remove team members.
 * Usage (repo root, PocketBase admin credentials in pocketbase/.env): npm run ensure:team-rules
 */
import { createAdminClient } from './pb-admin.mjs';
import { staffTeamRules } from './pb-schema.mjs';

try {
  const pb = await createAdminClient();
  const staff = await pb.collections.getOne('staff');
  await pb.collections.update(staff.id, staffTeamRules);
  console.log('Team rules applied to the staff collection:');
  for (const [k, v] of Object.entries(staffTeamRules)) console.log(`  ${k}: ${v}`);
} catch (e) {
  console.error(e?.response?.data ? JSON.stringify(e.response.data) : e.message || e);
  process.exit(1);
}
