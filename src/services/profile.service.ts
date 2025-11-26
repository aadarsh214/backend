import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';

// Local any-typed alias to avoid Prisma client typing mismatches in this file only
const prismaAny = prisma as any;

export class ProfileService {
  /**
   * Get profile by username
   */
  async getProfileByUsername(username: string, requestUserId?: string) {
    let profile = await prismaAny.profile.findUnique({
      where: { username },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: false as any, // Never expose email (ensured by select)
            createdAt: true,
          },
        },
      },
    });

    // If no profile exists but a user with this username does, auto-create a minimal profile
    if (!profile) {
      const user = await prismaAny.user.findFirst({ where: { username } });

      if (!user) {
        throw new Error('Profile not found');
      }

      profile = await prismaAny.profile.create({
        data: {
          userId: user.id,
          username,
          displayName: user.name,
          skills: [],
          languages: [],
          preferredTimezones: [],
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: false as any,
              createdAt: true,
            },
          },
        },
      });
    }

    let isOwner = false;
    let isFollowing = false;
    let followerCount = 0;
    let followingCount = 0;

    if (requestUserId) {
      isOwner = profile.userId === requestUserId;

      const follow = await prismaAny.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: requestUserId,
            followingId: profile.userId,
          },
        },
      });
      isFollowing = !!follow;
    }

    // Get follower counts
    followerCount = await prismaAny.follow.count({
      where: { followingId: profile.userId },
    });

    followingCount = await prismaAny.follow.count({
      where: { followerId: profile.userId },
    });

    return {
      ...profile,
      isOwner,
      isFollowing,
      followerCount,
      followingCount,
      shortUrl: `remoteok.in/${profile.username}`,
    };
  }

  /**
   * Update profile
   */
  async updateProfile(username: string, userId: string, updates: any) {
    const profile = await prismaAny.profile.findUnique({
      where: { username },
    });

    if (!profile) {
      throw new Error('Profile not found');
    }

    if (profile.userId !== userId) {
      throw new Error('Not authorized to update this profile');
    }

    // Validate and sanitize updates
    const allowedFields = [
      'displayName',
      'bio',
      'avatarUrl',
      'location',
      'residency',
      'nationality',
      'emailNotifications',
      'gender',
      'skills',
      'languages',
      'preferredPayCurrency',
      'preferredPayMin',
      'hourlyPayMin',
      'hourlyCurrency',
      'preferredTimezones',
      'available',
      'availableFrom',
      'badges',
      'employment',
      'sideProjects',
      'education',
      'contactUrl',
      'website',
      'telegram',
      'github',
      'twitter',
      'linkedin',
      'nomadList',
      'instagram',
    ];

    const updateData: any = {};
    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        updateData[field] = updates[field];
      }
    }

    const updated = await prismaAny.profile.update({
      where: { username },
      data: updateData,
    });

    logger.info(`Profile updated: ${username}`);
    return updated;
  }

  /**
   * Update last seen
   */
  async updateLastSeen(username: string, userId: string) {
    const profile = await prismaAny.profile.findUnique({
      where: { username },
    });

    if (!profile || profile.userId !== userId) {
      throw new Error('Not authorized');
    }

    await prismaAny.profile.update({
      where: { username },
      data: { lastSeen: new Date() },
    });
  }

  /**
   * Follow a user
   */
  async followUser(username: string, followerId: string) {
    const profile = await prismaAny.profile.findUnique({
      where: { username },
    });

    if (!profile) {
      throw new Error('Profile not found');
    }

    if (profile.userId === followerId) {
      throw new Error('Cannot follow yourself');
    }

    const existing = await prismaAny.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId,
          followingId: profile.userId,
        },
      },
    });

    if (existing) {
      return { isFollowing: true };
    }

    await prismaAny.follow.create({
      data: {
        followerId,
        followingId: profile.userId,
      },
    });

    const followerCount = await prismaAny.follow.count({
      where: { followingId: profile.userId },
    });

    logger.info(`User ${followerId} followed ${username}`);
    return { isFollowing: true, followerCount };
  }

  /**
   * Unfollow a user
   */
  async unfollowUser(username: string, followerId: string) {
    const profile = await prismaAny.profile.findUnique({
      where: { username },
    });

    if (!profile) {
      throw new Error('Profile not found');
    }

    await prismaAny.follow.deleteMany({
      where: {
        followerId,
        followingId: profile.userId,
      },
    });

    const followerCount = await prismaAny.follow.count({
      where: { followingId: profile.userId },
    });

    logger.info(`User ${followerId} unfollowed ${username}`);
    return { isFollowing: false, followerCount };
  }

  /**
   * Create contact request
   */
  async createContactRequest(username: string, data: { name: string; email: string; message: string; resumeUrl?: string }) {
    const profile = await prismaAny.profile.findUnique({
      where: { username },
      include: { user: true },
    });

    if (!profile) {
      throw new Error('Profile not found');
    }

    const contactRequest = await prismaAny.contactRequest.create({
      data: {
        profileId: profile.id,
        name: data.name,
        email: data.email,
        message: data.message,
        resumeUrl: data.resumeUrl,
      },
    });

    // TODO: Send email notification
    logger.info(`Contact request created for profile ${username}`);

    return { status: 'sent' };
  }

  /**
   * Create message
   */
  async createMessage(username: string, fromUserId: string, data: { subject: string; message: string }) {
    const profile = await prismaAny.profile.findUnique({
      where: { username },
    });

    if (!profile) {
      throw new Error('Profile not found');
    }

    if (profile.userId === fromUserId) {
      throw new Error('Cannot message yourself');
    }

    const message = await prismaAny.message.create({
      data: {
        fromUserId,
        toProfileId: profile.id,
        subject: data.subject,
        message: data.message,
      },
    });

    // TODO: Send email notification
    logger.info(`Message sent to profile ${username}`);

    return message;
  }

  /**
   * Delete profile and user account
   */
  async deleteAccount(username: string, userId: string) {
    const profile = await prismaAny.profile.findUnique({
      where: { username },
    });

    if (!profile || profile.userId !== userId) {
      throw new Error('Not authorized');
    }

    // Delete user (cascade will delete profile and related data)
    await prismaAny.user.delete({
      where: { id: userId },
    });

    logger.info(`Account deleted: ${username}`);
  }

  /**
   * Update username for the authenticated user with basic rate limiting
   */
  async updateUsername(userId: string, newUsername: string) {
    const normalized = newUsername.toLowerCase();

    if (!/^[a-z0-9._-]{3,30}$/.test(normalized)) {
      throw new Error('Invalid username format');
    }

    const profile = await prismaAny.profile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new Error('Profile not found');
    }

    if (profile.username === normalized) {
      return this.getProfileByUsername(normalized, userId);
    }

    // Check if username is already taken
    const existing = await prismaAny.profile.findUnique({
      where: { username: normalized },
    });

    if (existing) {
      throw new Error('Username already taken');
    }

    // Rate limit: max 2 changes in the last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentChanges = await prismaAny.usernameChange.count({
      where: {
        profileId: profile.id,
        createdAt: {
          gte: thirtyDaysAgo,
        },
      },
    });

    if (recentChanges >= 2) {
      throw new Error('Username can only be changed twice per month');
    }

    // Record username change
    await prismaAny.usernameChange.create({
      data: {
        profileId: profile.id,
        oldUsername: profile.username,
        newUsername: normalized,
      },
    });

    // Update profile and user
    await prismaAny.user.update({
      where: { id: userId },
      data: { username: normalized },
    });

    const updatedProfile = await prismaAny.profile.update({
      where: { id: profile.id },
      data: { username: normalized },
    });

    logger.info(`Username updated for user ${userId}: ${profile.username} -> ${normalized}`);

    return this.getProfileByUsername(updatedProfile.username, userId);
  }

  /**
   * Resolve an old username to the latest username, if it was changed
   */
  async resolveOldUsername(oldUsername: string) {
    const directProfile = await prismaAny.profile.findUnique({
      where: { username: oldUsername },
    });

    if (directProfile) {
      return { currentUsername: directProfile.username };
    }

    const lastChange = await prismaAny.usernameChange.findFirst({
      where: { oldUsername },
      orderBy: { createdAt: 'desc' },
    });

    if (!lastChange) {
      return null;
    }

    const currentProfile = await prismaAny.profile.findUnique({
      where: { id: lastChange.profileId },
    });

    if (!currentProfile) {
      return null;
    }

    return { currentUsername: currentProfile.username };
  }
}

export const profileService = new ProfileService();
