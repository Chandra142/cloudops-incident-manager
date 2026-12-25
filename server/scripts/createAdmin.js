import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import { z } from 'zod';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { getEnv } from '../src/config/env.js';
import { User } from '../src/models/index.js';
import { ROLES } from '../src/utils/constants.js';

dotenv.config();

const adminEnvSchema = z.object({
  ADMIN_NAME: z.string().trim().min(2).max(80),
  ADMIN_EMAIL: z.string().trim().toLowerCase().email(),
  ADMIN_PASSWORD: z
    .string()
    .min(10, 'ADMIN_PASSWORD must be at least 10 characters')
    .regex(/[A-Z]/, 'ADMIN_PASSWORD must include an uppercase letter')
    .regex(/[a-z]/, 'ADMIN_PASSWORD must include a lowercase letter')
    .regex(/[0-9]/, 'ADMIN_PASSWORD must include a number'),
});

async function run() {
  const env = getEnv();
  const parsed = adminEnvSchema.safeParse({
    ADMIN_NAME: process.env.ADMIN_NAME,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
  });

  if (!parsed.success) {
    console.error('[create-admin] Missing or invalid environment variables:');
    for (const issue of parsed.error.issues) {
      console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
    }
    process.exit(1);
  }

  await connectDatabase(env.MONGODB_URI);

  try {
    const existing = await User.findOne({ email: parsed.data.ADMIN_EMAIL });
    if (existing) {
      console.log(
        `[create-admin] User ${parsed.data.ADMIN_EMAIL} already exists (role: ${existing.role}). No changes made.`
      );
      return;
    }

    const passwordHash = await bcrypt.hash(parsed.data.ADMIN_PASSWORD, env.BCRYPT_SALT_ROUNDS);
    const admin = await User.create({
      name: parsed.data.ADMIN_NAME,
      email: parsed.data.ADMIN_EMAIL,
      passwordHash,
      role: ROLES.ADMIN,
      title: 'Site Reliability Lead',
      department: 'Platform Operations',
    });

    console.log(`[create-admin] Created administrator account: ${admin.email} (${admin._id})`);
  } finally {
    await disconnectDatabase();
  }
}

run().catch((err) => {
  console.error('[create-admin] Failed:', err.message);
  process.exit(1);
});
