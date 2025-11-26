import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/error.middleware';

export class CandidatesService {
  /**
   * Get all candidates with optional filters
   */
  async getCandidates(filters?: { skills?: string[] }, pagination?: { page: number; limit: number }) {
    const { page = 1, limit = 20 } = pagination || {};
    const skip = (page - 1) * limit;

    const where: any = {};

    if (filters?.skills && filters.skills.length > 0) {
      where.skills = { hasSome: filters.skills };
    }

    const [candidates, total] = await Promise.all([
      prisma.candidate.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              verified: true,
            },
          },
        },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.candidate.count({ where }),
    ]);

    return {
      candidates,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get candidate by ID
   */
  async getCandidate(candidateId: string) {
    const candidate = await prisma.candidate.findUnique({
      where: { id: candidateId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            verified: true,
            createdAt: true,
          },
        },
        applications: {
          include: {
            job: {
              select: {
                id: true,
                title: true,
                slug: true,
                company: {
                  select: {
                    name: true,
                  },
                },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!candidate) {
      throw new AppError(404, 'Candidate not found');
    }

    return candidate;
  }

  /**
   * Create or update candidate profile
   */
  async upsertCandidateProfile(
    userId: string,
    data: {
      skills: string[];
      bio?: string;
      experience?: string;
      resumeUrl?: string;
    }
  ) {
    const candidate = await prisma.candidate.upsert({
      where: { userId },
      create: {
        userId,
        ...data,
      },
      update: data,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // TODO: Generate AI summary and embedding
    // await matchService.indexCandidate(candidate);

    return candidate;
  }

  /**
   * Get candidate applications
   */
  async getCandidateApplications(userId: string) {
    const candidate = await prisma.candidate.findUnique({
      where: { userId },
    });

    if (!candidate) {
      throw new AppError(404, 'Candidate profile not found');
    }

    const applications = await prisma.application.findMany({
      where: { candidateId: candidate.id },
      include: {
        job: {
          include: {
            company: {
              select: {
                name: true,
                logo: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return applications;
  }
}

export const candidatesService = new CandidatesService();
