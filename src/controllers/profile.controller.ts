import { Request, Response, NextFunction } from 'express';
import { profileService } from '../services/profile.service';
import { logger } from '../lib/logger';

export class ProfileController {
  private normalizeUsername(username: string) {
    return username.startsWith('@') ? username.slice(1) : username;
  }
  /**
   * Get profile by username
   */
  async getProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const { username } = req.params;
      const normalizedUsername = this.normalizeUsername(username);
      const requestUserId = req.user?.id;

      const profile = await profileService.getProfileByUsername(normalizedUsername, requestUserId);

      // Set cache headers
      res.setHeader('Cache-Control', 'public, max-age=30');
      res.setHeader('ETag', `"${profile.updatedAt.getTime()}"`);

      res.json(profile);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update profile
   */
  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const { username } = req.params;
      const normalizedUsername = this.normalizeUsername(username);
      const userId = req.user!.id;

      const profile = await profileService.updateProfile(normalizedUsername, userId, req.body);
      res.json(profile);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update last seen (heartbeat)
   */
  async heartbeat(req: Request, res: Response, next: NextFunction) {
    try {
      const { username } = req.params;
      const normalizedUsername = this.normalizeUsername(username);
      const userId = req.user!.id;

      await profileService.updateLastSeen(normalizedUsername, userId);
      res.json({ status: 'ok' });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Follow user
   */
  async followUser(req: Request, res: Response, next: NextFunction) {
    try {
      const { username } = req.params;
      const normalizedUsername = this.normalizeUsername(username);
      const followerId = req.user!.id;

      const result = await profileService.followUser(normalizedUsername, followerId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Unfollow user
   */
  async unfollowUser(req: Request, res: Response, next: NextFunction) {
    try {
      const { username } = req.params;
      const normalizedUsername = this.normalizeUsername(username);
      const followerId = req.user!.id;

      const result = await profileService.unfollowUser(normalizedUsername, followerId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Contact user
   */
  async contactUser(req: Request, res: Response, next: NextFunction) {
    try {
      const { username } = req.params;
      const normalizedUsername = this.normalizeUsername(username);
      const result = await profileService.createContactRequest(normalizedUsername, req.body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Send message
   */
  async sendMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const { username } = req.params;
      const normalizedUsername = this.normalizeUsername(username);
      const fromUserId = req.user!.id;

      const message = await profileService.createMessage(normalizedUsername, fromUserId, req.body);
      res.json(message);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Delete account
   */
  async deleteAccount(req: Request, res: Response, next: NextFunction) {
    try {
      const { username } = req.params;
      const normalizedUsername = this.normalizeUsername(username);
      const userId = req.user!.id;

      await profileService.deleteAccount(normalizedUsername, userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update current user's username
   */
  async updateUsername(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const { username } = req.body as { username: string };

      const profile = await profileService.updateUsername(userId, username);
      res.json(profile);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Resolve old username to the current one
   */
  async resolveOldUsername(req: Request, res: Response, next: NextFunction) {
    try {
      const { oldUsername } = req.params;
      const normalizedOld = this.normalizeUsername(oldUsername);
      const result = await profileService.resolveOldUsername(normalizedOld);

      if (!result) {
        return res.status(404).json({ error: 'Profile not found' });
      }

      // Return JSON helper for frontend; could also set Location header for redirects
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
}

export const profileController = new ProfileController();
