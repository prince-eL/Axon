import { PrismaClient, type Role } from '@prisma/client';
import { hashSecret } from '../src/auth/passwords.js';

/** Bootstraps the central admin and global board; optionally adds two demo schools. Safe to re-run. */
const db = new PrismaClient();

const DEMO_PASSWORD = 'demo-password-123';
const DEMO_SCHOOLS = [
  {
    name: 'Kampala Hillside Secondary School',
    district: 'Kampala',
    passkey: 'hillside-2026',
    members: [
      {
        username: 'hillside_admin',
        displayName: 'Mrs. Nakato (Admin)',
        role: 'SCHOOL_ADMIN' as Role,
      },
      { username: 'amara.k', displayName: 'Amara Kintu', role: 'STUDENT' as Role },
      { username: 'joel.m', displayName: 'Joel Mugisha', role: 'STUDENT' as Role },
    ],
  },
  {
    name: 'Lakeside College Mbarara',
    district: 'Mbarara',
    passkey: 'lakeside-2026',
    members: [
      {
        username: 'lakeside_admin',
        displayName: 'Mr. Tumusiime (Admin)',
        role: 'SCHOOL_ADMIN' as Role,
      },
      { username: 'grace.a', displayName: 'Grace Atuhaire', role: 'STUDENT' as Role },
    ],
  },
];

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

async function seedCentralAdmin() {
  const username = requireEnv('CENTRAL_ADMIN_USERNAME').toLowerCase();
  const passwordHash = await hashSecret(requireEnv('CENTRAL_ADMIN_PASSWORD'));
  await db.user.upsert({
    where: { username },
    update: {},
    create: {
      username,
      displayName: 'Axon Central Admin',
      passwordHash,
      role: 'CENTRAL_ADMIN',
      status: 'ACTIVE',
    },
  });
}

async function seedGlobalBoard() {
  const existing = await db.board.findFirst({ where: { kind: 'GLOBAL' } });
  if (!existing) await db.board.create({ data: { kind: 'GLOBAL' } });
}

async function seedDemoSchool(demo: (typeof DEMO_SCHOOLS)[number], passwordHash: string) {
  const school = await db.school.upsert({
    where: { name: demo.name },
    update: {},
    create: {
      name: demo.name,
      district: demo.district,
      passkeyHash: await hashSecret(demo.passkey),
      board: { create: { kind: 'SCHOOL' } },
    },
  });
  for (const member of demo.members) {
    await db.user.upsert({
      where: { username: member.username },
      update: {},
      create: { ...member, passwordHash, status: 'ACTIVE', schoolId: school.id },
    });
  }
}

async function main() {
  await seedCentralAdmin();
  await seedGlobalBoard();
  if (process.env.SEED_DEMO_DATA === 'true') {
    const passwordHash = await hashSecret(DEMO_PASSWORD);
    for (const demo of DEMO_SCHOOLS) await seedDemoSchool(demo, passwordHash);
  }
  console.log('Seed complete');
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed', error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
