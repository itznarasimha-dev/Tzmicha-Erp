import { queryAsOwner } from './src/db/pool.js';
import { hashPassword, verifyPassword } from './src/lib/passwords.js';

async function main() {
  console.log('=== Step 1: Checking Organizations and Users in Database ===');
  const orgs = await queryAsOwner<any>('select id, team_id, name, status from erp.organizations');
  console.log('Organizations:', orgs);

  const users = await queryAsOwner<any>(`
    select u.id, u.email, u.name, r.code as role, u.password_hash, o.team_id
    from erp.users u
    join erp.roles r on r.id = u.role_id
    join erp.organizations o on o.id = u.org_id
    order by u.email
  `);
  console.log(`Found ${users.length} users in database:`);
  for (const u of users) {
    const hasHash = Boolean(u.password_hash);
    const matchesDefaultPass = verifyPassword('TzSureshmd@123', u.password_hash);
    console.log(`- [${u.team_id}] ${u.email} (${u.role}): hash=${hasHash ? 'YES' : 'NO'}, TzSureshmd@123 valid=${matchesDefaultPass}`);
  }
}

main().catch(console.error).finally(() => process.exit(0));
