import { Request, Response } from 'express';
import { candidatesService } from '../services/candidates.service';
import { asyncHandler } from '../middlewares/error.middleware';

export class CandidatesController {
  /**
   * GET /api/candidates
   */
  getCandidates = asyncHandler(async (req: Request, res: Response) => {
    const { skills, page = '1', limit = '20' } = req.query;

    const filters = {
      skills: skills ? (Array.isArray(skills) ? skills : [skills]) as string[] : undefined,
    };

    const pagination = {
      page: parseInt(page as string),
      limit: parseInt(limit as string),
    };

    const result = await candidatesService.getCandidates(filters, pagination);

    res.json(result);
  });

  /**
   * GET /api/candidates/:id
   */
  getCandidate = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    const candidate = await candidatesService.getCandidate(id);

    res.json({ candidate });
  });

  /**
   * POST /api/candidates (create or update profile)
   */
  createOrUpdateProfile = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const candidate = await candidatesService.upsertCandidateProfile(userId, req.body);

    res.status(201).json({
      message: 'Candidate profile saved successfully',
      candidate,
    });
  });

  /**
   * GET /api/candidates/me/applications
   */
  getMyApplications = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const applications = await candidatesService.getCandidateApplications(userId);

    res.json({ applications });
  });
}

export const candidatesController = new CandidatesController();
