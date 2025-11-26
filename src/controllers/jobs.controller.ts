import { Request, Response } from 'express';
import { jobsService } from '../services/jobs.service';
import { asyncHandler } from '../middlewares/error.middleware';

export class JobsController {
  /**
   * GET /api/jobs
   */
  getJobs = asyncHandler(async (req: Request, res: Response) => {
    const {
      q,
      category,
      tags,
      location,
      salaryMin,
      remote,
      page = '1',
      limit = '20',
    } = req.query;

    const filters = {
      q: q as string,
      category: category as string,
      tags: tags ? (Array.isArray(tags) ? tags : [tags]) as string[] : undefined,
      location: location as string,
      salaryMin: salaryMin ? parseInt(salaryMin as string) : undefined,
      remote: remote === 'true' ? true : remote === 'false' ? false : undefined,
    };

    const pagination = {
      page: parseInt(page as string),
      limit: parseInt(limit as string),
    };

    const result = await jobsService.getJobs(filters, pagination);

    res.json(result);
  });

  /**
   * GET /api/jobs/feed/rss
   */
  getRssFeed = asyncHandler(async (_: Request, res: Response) => {
    const result = await jobsService.getJobs({}, { page: 1, limit: 50 });
    const jobs = result.jobs;

    const rss = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0">
<channel>
 <title>RemoteIQ Jobs</title>
 <description>Latest remote jobs from RemoteIQ</description>
 <link>https://remoteiq.in</link>
 ${jobs.map((job: any) => `
 <item>
  <title>${job.title} at ${job.company.name}</title>
  <description>${job.description}</description>
  <link>https://remoteiq.in/remote-jobs/${job.slug}</link>
  <pubDate>${new Date(job.createdAt).toUTCString()}</pubDate>
  <guid>https://remoteiq.in/remote-jobs/${job.slug}</guid>
 </item>`).join('')}
</channel>
</rss>`;

    res.set('Content-Type', 'text/xml');
    res.send(rss);
  });

  /**
   * GET /api/jobs/feed/json
   */
  getJsonFeed = asyncHandler(async (_req: Request, res: Response) => {
    const result = await jobsService.getJobs({}, { page: 1, limit: 50 });
    
    res.json(result.jobs.map((job: any) => ({
      id: job.id,
      title: job.title,
      company: job.company.name,
      slug: job.slug,
      url: `https://remoteiq.in/remote-jobs/${job.slug}`,
      date: job.createdAt,
      tags: job.tags,
      location: job.location,
      salary_min: job.salaryMin,
      salary_max: job.salaryMax,
      currency: job.currency
    })));
  });

  /**
   * GET /api/jobs/feed/txt
   */
  getTextFeed = asyncHandler(async (_: Request, res: Response) => {
    const result = await jobsService.getJobs({}, { page: 1, limit: 50 });
    
    const text = result.jobs.map((job: any) => 
      `${job.title} at ${job.company.name}\nhttps://remoteiq.in/remote-jobs/${job.slug}\n`
    ).join('\n');

    res.set('Content-Type', 'text/plain');
    res.send(text);
  });

  /**
   * GET /api/jobs/:id or /api/jobs/slug/:slug
   */
  getJob = asyncHandler(async (req: Request, res: Response) => {
    const { id, slug } = req.params;
    const identifier = id || slug;

    const job = await jobsService.getJob(identifier);

    res.json({ job });
  });

  /**
   * POST /api/jobs
   */
  createJob = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const job = await jobsService.createJob(userId, req.body);

    res.status(201).json({
      message: 'Job created successfully',
      job,
    });
  });

  /**
   * PATCH /api/jobs/:id
   */
  updateJob = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const userId = req.user!.id;

    const job = await jobsService.updateJob(id, userId, req.body);

    res.json({
      message: 'Job updated successfully',
      job,
    });
  });

  /**
   * DELETE /api/jobs/:id
   */
  deleteJob = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const userId = req.user!.id;

    const result = await jobsService.deleteJob(id, userId);

    res.json(result);
  });

  /**
   * POST /api/apply
   */
  applyToJob = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const application = await jobsService.applyToJob(userId, req.body);

    res.status(201).json({
      message: 'Application submitted successfully',
      application,
    });
  });
}

export const jobsController = new JobsController();
