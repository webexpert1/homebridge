import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  // ── Users ────────────────────────────────────────────────────────────────
  const adminHash = await bcrypt.hash('Admin1234!', 12);
  const userHash = await bcrypt.hash('User1234!', 12);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@homebridge.local' },
    update: {},
    create: {
      email: 'admin@homebridge.local',
      passwordHash: adminHash,
      firstName: 'Admin',
      lastName: 'User',
      role: 'ADMIN',
      emailVerifiedAt: new Date(),
    },
  });

  const user = await prisma.user.upsert({
    where: { email: 'user@homebridge.local' },
    update: {},
    create: {
      email: 'user@homebridge.local',
      passwordHash: userHash,
      firstName: 'Test',
      lastName: 'User',
      role: 'USER',
      emailVerifiedAt: new Date(),
    },
  });

  // ── Beneficiary ──────────────────────────────────────────────────────────
  await prisma.beneficiary.upsert({
    where: {
      userId_accountNumber_bankCode: {
        userId: user.id,
        accountNumber: '0123456789',
        bankCode: '058',
      },
    },
    update: {},
    create: {
      userId: user.id,
      name: 'Jane Doe',
      accountNumber: '0123456789',
      bankCode: '058',
      bankName: 'GTBank',
      state: 'Lagos',
      status: 'VERIFIED',
      verifiedAt: new Date(),
      verificationMessage: 'Seeded — pre-verified for local dev',
    },
  });

  console.log('✅ Seed complete');
  console.log(`   admin : admin@homebridge.local  / Admin1234!`);
  console.log(`   user  : user@homebridge.local   / User1234!`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
