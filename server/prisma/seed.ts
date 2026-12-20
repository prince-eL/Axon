import { PrismaClient, type Role } from '@prisma/client';
import { recordAudit } from '../src/audit.js';
import { hashSecret, verifySecret } from '../src/auth/passwords.js';

/** Bootstraps the central admin and global board; optionally adds two demo schools. Safe to run on every start. */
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

/**
 * Creates the central admin, or brings its password in line with CENTRAL_ADMIN_PASSWORD.
 * The host's environment is the source of truth, so a forgotten password is reset by changing
 * the variable and redeploying; no database shell is needed (Render's free plan has none).
 */
async function seedCentralAdmin() {
  const username = requireEnv('CENTRAL_ADMIN_USERNAME').toLowerCase();
  const password = requireEnv('CENTRAL_ADMIN_PASSWORD');

  const existing = await db.user.findUnique({ where: { username } });
  if (!existing) {
    await createCentralAdmin(username, password);
    return;
  }
  // Never take over someone else's account just because the configured name matches it.
  if (existing.role !== 'CENTRAL_ADMIN') {
    throw new Error(
      `Username "${username}" belongs to a ${existing.role} account; choose another CENTRAL_ADMIN_USERNAME`,
    );
  }
  if (!(await verifySecret(password, existing.passwordHash))) {
    await resetCentralAdminPassword(existing.id, password);
  }
}

async function createCentralAdmin(username: string, password: string) {
  const passwordHash = await hashSecret(password);
  await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        username,
        displayName: 'Axon Central Admin',
        passwordHash,
        role: 'CENTRAL_ADMIN',
        status: 'ACTIVE',
      },
    });
    await recordAudit(seedAuditEntry('central_admin.create', user.id), tx);
  });
  console.log(`Created central admin "${username}"`);
}

async function resetCentralAdminPassword(userId: string, password: string) {
  const passwordHash = await hashSecret(password);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { passwordHash } });
    // Sessions were issued under the old password, so sign the admin out everywhere.
    await tx.session.deleteMany({ where: { userId } });
    await recordAudit(seedAuditEntry('central_admin.password_reset', userId), tx);
  });
  console.log('Central admin password updated from CENTRAL_ADMIN_PASSWORD');
}

function seedAuditEntry(action: string, userId: string) {
  return {
    actorId: null,
    action,
    outcome: 'SUCCESS' as const,
    targetType: 'User',
    targetId: userId,
    metadata: { source: 'seed' },
  };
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
