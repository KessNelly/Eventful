import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash('SecurePass1', 12);

  const creator = await prisma.user.upsert({
    where: { email: 'creator@eventful.app' },
    update: {},
    create: {
      email: 'creator@eventful.app',
      password,
      firstName: 'Ada',
      lastName: 'Lovelace',
      role: 'CREATOR',
      isVerified: true,
    },
  });

  const eventee = await prisma.user.upsert({
    where: { email: 'eventee@eventful.app' },
    update: {},
    create: {
      email: 'eventee@eventful.app',
      password,
      firstName: 'Alan',
      lastName: 'Turing',
      role: 'EVENTEE',
      isVerified: true,
    },
  });

  console.log('Seeded users:', { creator: creator.email, eventee: eventee.email });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
