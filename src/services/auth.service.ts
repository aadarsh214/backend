import bcrypt from 'bcrypt';
import jwt, { type Secret, type SignOptions } from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { config } from '../config';
import { AppError } from '../middlewares/error.middleware';

export class AuthService {
  /**
   * Register a new user
   */
  async signup(data: { name: string; email: string; password: string; role: string; username?: string }) {
    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: data.email },
    });

    if (existingUser) {
      throw new AppError(409, 'User with this email already exists');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(data.password, 10);

    // Normalize and determine username
    const requestedUsername = data.username?.toLowerCase();

    // Check username uniqueness if provided
    if (requestedUsername) {
      const existingByUsername = await prisma.profile.findUnique({
        where: { username: requestedUsername },
      });

      if (existingByUsername) {
        throw new AppError(409, 'Username already taken');
      }
    }

    // Create user
    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        username: requestedUsername ?? null,
        password: hashedPassword,
        role: data.role,
      },
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        role: true,
        verified: true,
        createdAt: true,
      },
    });

    // Determine final username, generating one if needed
    const baseForUsername = requestedUsername || this.deriveUsernameBase(data.name, data.email);
    const finalUsername = await this.generateUniqueUsername(baseForUsername);

    // Ensure User.username is set (might be null when requestedUsername was undefined)
    if (!user.username || user.username !== finalUsername) {
      await prisma.user.update({
        where: { id: user.id },
        data: { username: finalUsername },
      });
      (user as any).username = finalUsername;
    }

    // Create associated profile based on role
    if (data.role === 'employer') {
      await prisma.company.create({
        data: {
          userId: user.id,
          name: data.name,
        },
      });
    } else if (data.role === 'candidate') {
      await prisma.candidate.create({
        data: {
          userId: user.id,
          skills: [],
        },
      });
    }

    // Create public profile with username
    const profile = await prisma.profile.create({
      data: {
        userId: user.id,
        username: finalUsername,
        displayName: data.name,
        skills: [],
        languages: [],
        preferredTimezones: [],
      },
    });

    // Generate JWT token
    const token = this.generateToken(user.id, user.role);

    return { user, token, profile };
  }

  /**
   * Login user
   */
  async login(email: string, password: string) {
    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new AppError(401, 'Invalid credentials');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      throw new AppError(401, 'Invalid credentials');
    }

    // Backfill username & public profile for legacy users that don't have one yet
    if (!user.username) {
      // Derive a safe base and generate a unique username
      const base = this.deriveUsernameBase(user.name, user.email);
      const finalUsername = await this.generateUniqueUsername(base);

      const updatedUser = await prisma.user.update({
        where: { id: user.id },
        data: { username: finalUsername },
      });

      // Ensure a Profile exists and its username matches
      let profile = await prisma.profile.findUnique({
        where: { userId: user.id },
      });

      if (!profile) {
        await prisma.profile.create({
          data: {
            userId: user.id,
            username: finalUsername,
            displayName: user.name,
            skills: [],
            languages: [],
            preferredTimezones: [],
          },
        });
      } else if (profile.username !== finalUsername) {
        await prisma.profile.update({
          where: { id: profile.id },
          data: { username: finalUsername },
        });
      }

      // Mutate in-memory user object so the response includes username
      (user as any).username = updatedUser.username;
    }

    // Generate JWT token
    const token = this.generateToken(user.id, user.role);

    // Return user without password
    const { password: _, ...userWithoutPassword } = user;

    return { user: userWithoutPassword, token };
  }

  /**
   * Generate JWT token
   */
  private generateToken(userId: string, role: string): string {
    const payload = { userId, role };
    const secret: Secret = config.jwt.secret as unknown as Secret;
    const options: SignOptions = { expiresIn: config.jwt.expiresIn as unknown as SignOptions['expiresIn'] };

    return jwt.sign(payload, secret, options);
  }

  /**
   * Get user profile by ID
   */
  async getUserProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        verified: true,
        createdAt: true,
        candidate: {
          select: {
            id: true,
            skills: true,
            bio: true,
            resumeUrl: true,
            aiSummary: true,
          },
        },
        company: {
          select: {
            id: true,
            name: true,
            website: true,
            verified: true,
          },
        },
      },
    });

    if (!user) {
      throw new AppError(404, 'User not found');
    }

    return user;
  }

  /**
   * Derive a safe base username from name or email
   */
  private deriveUsernameBase(name: string, email: string): string {
    const fromName = name
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '')
      .slice(0, 20);

    if (fromName.length >= 3) return fromName;

    const emailLocal = email.split('@')[0] || 'user';
    const fromEmail = emailLocal
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '')
      .slice(0, 20);

    return fromEmail.length >= 3 ? fromEmail : 'user';
  }

  /**
   * Generate a unique username by trying variations until available
   */
  private async generateUniqueUsername(base: string): Promise<string> {
    const normalizedBase = base.toLowerCase().replace(/[^a-z0-9._-]/g, '') || 'user';
    const candidates: string[] = [];

    // Primary candidates
    candidates.push(normalizedBase);
    candidates.push(`${normalizedBase}_${Math.floor(10 + Math.random() * 90)}`);
    candidates.push(`swift_${normalizedBase}`);
    candidates.push(`${normalizedBase}.dev`);

    // Add a few more numbered variants
    for (let i = 0; i < 3; i++) {
      candidates.push(`${normalizedBase}_${Math.floor(100 + Math.random() * 900)}`);
    }

    for (const candidate of candidates) {
      if (candidate.length < 3 || candidate.length > 30) continue;

      const existingProfile = await prisma.profile.findUnique({ where: { username: candidate } });
      const existingUserByUsername = await prisma.user.findFirst({ where: { username: candidate } });

      if (!existingProfile && !existingUserByUsername) {
        return candidate;
      }
    }

    // Fallback with timestamp
    const fallback = `${normalizedBase}_${Date.now().toString(36).slice(-4)}`;
    return fallback.slice(0, 30);
  }
}

export const authService = new AuthService();
