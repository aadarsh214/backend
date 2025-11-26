import { Request, Response } from 'express';
import { authService } from '../services/auth.service';
import { asyncHandler } from '../middlewares/error.middleware';

export class AuthController {
  /**
   * POST /api/auth/signup
   */
  signup = asyncHandler(async (req: Request, res: Response) => {
    const { name, email, password, role } = req.body;

    const result = await authService.signup({ name, email, password, role });

    res.status(201).json({
      message: 'User created successfully',
      ...result,
    });
  });

  /**
   * POST /api/auth/login
   */
  login = asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = req.body;

    const result = await authService.login(email, password);

    res.json({
      message: 'Login successful',
      ...result,
    });
  });

  /**
   * GET /api/auth/me
   */
  me = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const user = await authService.getUserProfile(userId);

    res.json({ user });
  });
}

export const authController = new AuthController();
