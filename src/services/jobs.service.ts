import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/error.middleware';
import { generateUniqueSlug } from '../utils/slugify';
import { JobFilters, PaginationParams } from '../types';

export class JobsService {
  /**
   * Get paginated list of jobs with filters
   */
  async getJobs(filters: JobFilters, pagination: PaginationParams) {
    const { page, limit } = pagination;
    const skip = (page - 1) * limit;

    const where: any = {};

    // Search query
    if (filters.q) {
      where.OR = [
        { title: { contains: filters.q, mode: 'insensitive' } },
        { description: { contains: filters.q, mode: 'insensitive' } },
        { tags: { hasSome: [filters.q] } },
      ];
    }

    // Tags filter
    if (filters.tags && filters.tags.length > 0) {
      where.tags = { hasSome: filters.tags };
    }

    // Location filter
    if (filters.location) {
      where.location = { contains: filters.location, mode: 'insensitive' };
    }

    // Salary filter
    if (filters.salaryMin) {
      where.salaryMin = { gte: filters.salaryMin };
    }

    // Remote filter
    if (filters.remote !== undefined) {
      where.remote = filters.remote;
    }

    const [jobs, total] = await Promise.all([
      prisma.job.findMany({
        where,
        include: {
          company: {
            select: {
              name: true,
              logo: true,
              verified: true,
            },
          },
          _count: {
            select: { applications: true },
          },
        },
        orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.job.count({ where }),
    ]);

    return {
      jobs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get job by ID or slug
   */
  async getJob(identifier: string) {
    const job = await prisma.job.findFirst({
      where: {
        OR: [{ id: identifier }, { slug: identifier }],
      },
      include: {
        company: {
          select: {
            id: true,
            name: true,
            website: true,
            logo: true,
            verified: true,
          },
        },
        _count: {
          select: { applications: true },
        },
      },
    });

    if (!job) {
      throw new AppError(404, 'Job not found');
    }

    return job;
  }

  /**
   * Create a new job
   */
  async createJob(userId: string, data: any) {
    // Get user's company
    const company = await prisma.company.findUnique({
      where: { userId },
    });

    if (!company) {
      throw new AppError(403, 'Only employers can post jobs');
    }

    // Create job with generated slug
    const job = await prisma.job.create({
      data: {
        ...data,
        slug: '', // Temporary, will be updated
        companyId: company.id,
      },
      include: {
        company: {
          select: {
            name: true,
            logo: true,
            verified: true,
          },
        },
      },
    });

    // Generate unique slug with job ID
    const slug = generateUniqueSlug(job.title, job.id);

    // Update job with slug
    const updatedJob = await prisma.job.update({
      where: { id: job.id },
      data: { slug },
      include: {
        company: {
          select: {
            name: true,
            logo: true,
            verified: true,
          },
        },
      },
    });

    // TODO: Asynchronously create embedding and index in vector DB
    // await matchService.indexJob(updatedJob);

    return updatedJob;
  }

  /**
   * Update a job
   */
  async updateJob(jobId: string, userId: string, data: any) {
    // Check if user owns the job
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: { company: true },
    });

    if (!job) {
      throw new AppError(404, 'Job not found');
    }

    if (job.company.userId !== userId) {
      throw new AppError(403, 'You do not have permission to update this job');
    }

    // Update job
    const updatedJob = await prisma.job.update({
      where: { id: jobId },
      data,
      include: {
        company: {
          select: {
            name: true,
            logo: true,
            verified: true,
          },
        },
      },
    });

    return updatedJob;
  }

  /**
   * Delete a job
   */
  async deleteJob(jobId: string, userId: string) {
    // Check if user owns the job
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: { company: true },
    });

    if (!job) {
      throw new AppError(404, 'Job not found');
    }

    if (job.company.userId !== userId) {
      throw new AppError(403, 'You do not have permission to delete this job');
    }

    // Delete job
    await prisma.job.delete({
      where: { id: jobId },
    });

    return { message: 'Job deleted successfully' };
  }

  /**
   * Apply to a job
   */
  async applyToJob(userId: string, data: { jobId: string; coverLetter?: string; resumeUrl?: string }) {
    // Get candidate profile
    const candidate = await prisma.candidate.findUnique({
      where: { userId },
    });

    if (!candidate) {
      throw new AppError(403, 'Only candidates can apply to jobs');
    }

    // Check if job exists
    const job = await prisma.job.findUnique({
      where: { id: data.jobId },
    });

    if (!job) {
      throw new AppError(404, 'Job not found');
    }

    // Check if already applied
    const existingApplication = await prisma.application.findUnique({
      where: {
        jobId_candidateId: {
          jobId: data.jobId,
          candidateId: candidate.id,
        },
      },
    });

    if (existingApplication) {
      throw new AppError(409, 'You have already applied to this job');
    }

    // Create application
    const application = await prisma.application.create({
      data: {
        jobId: data.jobId,
        candidateId: candidate.id,
        userId: candidate.userId,
        coverLetter: data.coverLetter,
        resumeUrl: data.resumeUrl,
      },
      include: {
        job: {
          include: {
            company: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    // TODO: Send email notification to employer
    // await emailService.sendApplicationNotification(application);

    return application;
  }
}

export const jobsService = new JobsService();
