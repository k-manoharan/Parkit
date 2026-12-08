import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();
async function main() {
  const admins = await p.adminUser.findMany({ select: { email: true, role: true, password_hash: true } });
  console.log('Admin users in DB:', JSON.stringify(admins, null, 2));
  if (admins.length === 0) console.log('⚠️  NO ADMIN USERS FOUND — seed has not run!');
  await p.$disconnect();
}
main().catch(e => { console.error(e.message); p.$disconnect(); });
