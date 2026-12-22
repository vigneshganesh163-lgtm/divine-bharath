import path from 'path';
import readline from 'readline';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { hashPassword, validatePasswordStrength } from '../utils/password';
import { SUPER_ADMIN_ROLE_SLUG } from '../constants/rbac';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const bootstrapInputSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(150),
  password: z.string().min(1, 'Password is required')
});

function parseArg(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index !== -1 && process.argv[index + 1]) {
    return process.argv[index + 1];
  }
  return undefined;
}

function promptText(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function promptHiddenPassword(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(
        new Error(
          'Non-interactive terminal detected. Provide BOOTSTRAP_ADMIN_PASSWORD via environment variable.'
        )
      );
      return;
    }

    process.stdout.write(question);
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();

    let value = '';
    const onData = (chunk: Buffer) => {
      const char = chunk.toString('utf8');
      if (char === '\r' || char === '\n') {
        stdin.setRawMode(Boolean(wasRaw));
        stdin.pause();
        stdin.removeListener('data', onData);
        process.stdout.write('\n');
        resolve(value);
      } else if (char === '\u0003') {
        stdin.setRawMode(Boolean(wasRaw));
        process.stdout.write('\n');
        process.exit(130);
      } else if (char === '\u007f' || char === '\b') {
        value = value.slice(0, -1);
      } else {
        value += char;
      }
    };

    stdin.on('data', onData);
  });
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL must be configured before bootstrapping a Super Admin.');
  }

  let email = parseArg('--email') ?? process.env.BOOTSTRAP_ADMIN_EMAIL;
  let fullName = parseArg('--name') ?? process.env.BOOTSTRAP_ADMIN_NAME;
  let password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

  if (!email && process.stdin.isTTY) {
    email = await promptText('Super Admin Email: ');
  }
  if (!fullName && process.stdin.isTTY) {
    fullName = await promptText('Super Admin Full Name: ');
  }
  if (!password && process.stdin.isTTY) {
    password = await promptHiddenPassword('Super Admin Password (min 12 chars, mixed + symbol): ');
    const confirm = await promptHiddenPassword('Confirm Super Admin Password: ');
    if (password !== confirm) {
      throw new Error('Password confirmation did not match.');
    }
  }

  const parsed = bootstrapInputSchema.safeParse({ email, fullName, password });
  if (!parsed.success) {
    const msgs = parsed.error.issues.map((i) => `- ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(
      `Explicit valid credentials are required (no defaults are provided):\n${msgs}`
    );
  }

  const strength = validatePasswordStrength(parsed.data.password);
  if (!strength.valid) {
    throw new Error(
      `Super Admin password does not meet security policy:\n${strength.errors.map((e) => `- ${e}`).join('\n')}`
    );
  }

  const prisma = new PrismaClient();
  try {
    const superAdminRole = await prisma.role.findUnique({
      where: { slug: SUPER_ADMIN_ROLE_SLUG }
    });

    if (!superAdminRole) {
      throw new Error(
        `Role "${SUPER_ADMIN_ROLE_SLUG}" not found. Run "npm run prisma:seed" first.`
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);

    const existing = await prisma.adminUser.findUnique({
      where: { email: parsed.data.email }
    });

    if (existing) {
      throw new Error(
        `An AdminUser with email "${parsed.data.email}" already exists. Bootstrap refuses to silently overwrite existing accounts.`
      );
    }

    const createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.adminUser.create({
        data: {
          email: parsed.data.email,
          fullName: parsed.data.fullName,
          passwordHash,
          isActive: true
        }
      });

      await tx.userRole.create({
        data: {
          adminUserId: user.id,
          roleId: superAdminRole.id
        }
      });

      await tx.activityLog.create({
        data: {
          actorId: null,
          actorType: 'SYSTEM',
          module: 'user_management',
          action: 'bootstrap_super_admin',
          entityType: 'AdminUser',
          entityId: user.id,
          afterJson: {
            email: user.email,
            fullName: user.fullName,
            role: superAdminRole.slug
          }
        }
      });

      return user;
    });

    // Never print the password
    console.log('Super Admin account bootstrapped successfully.');
    console.log(`  ID:    ${createdUser.id}`);
    console.log(`  Email: ${createdUser.email}`);
    console.log(`  Name:  ${createdUser.fullName}`);
    console.log(`  Role:  ${superAdminRole.name} (${superAdminRole.slug})`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(`Bootstrap failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
