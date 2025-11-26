import { Request, Response } from 'express';
import { matchService } from '../services/match.service';
import { asyncHandler, AppError } from '../middlewares/error.middleware';

export class MatchController {
  /**
   * POST /api/match - Find matching candidates for a job
   */
  findMatches = asyncHandler(async (req: Request, res: Response) => {
    const { jobId, jobDescription, topK = 10 } = req.body;

    if (!jobId && !jobDescription) {
      throw new AppError(400, 'Either jobId or jobDescription must be provided');
    }

    let matches;

    if (jobId) {
      matches = await matchService.findMatchingCandidates(jobId, topK);
    } else {
      matches = await matchService.findMatchingCandidatesForDescription(jobDescription, topK);
    }

    res.json({
      matches,
      count: matches.length,
    });
  });
}

export const matchController = new MatchController();
