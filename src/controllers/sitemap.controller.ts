import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler } from '../middlewares/error.middleware';

export class SitemapController {
  /**
   * GET /api/sitemap.xml
   */
  generateSitemap = asyncHandler(async (_req: Request, res: Response) => {
    const jobs = await prisma.job.findMany({
      select: {
        slug: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
    });

    const baseUrl = 'https://remoteiq.in';

    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

    // Homepage
    xml += '  <url>\n';
    xml += `    <loc>${baseUrl}</loc>\n`;
    xml += '    <changefreq>daily</changefreq>\n';
    xml += '    <priority>1.0</priority>\n';
    xml += '  </url>\n';

    // Job pages
    for (const job of jobs) {
      xml += '  <url>\n';
      xml += `    <loc>${baseUrl}/jobs/${job.slug}</loc>\n`;
      xml += `    <lastmod>${job.updatedAt.toISOString()}</lastmod>\n`;
      xml += '    <changefreq>weekly</changefreq>\n';
      xml += '    <priority>0.8</priority>\n';
      xml += '  </url>\n';
    }

    xml += '</urlset>';

    res.header('Content-Type', 'application/xml');
    res.send(xml);
  });

  /**
   * GET /api/rss
   */
  generateRSS = asyncHandler(async (_req: Request, res: Response) => {
    const jobs = await prisma.job.findMany({
      include: {
        company: {
          select: {
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const baseUrl = 'https://remoteiq.in';

    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<rss version="2.0">\n';
    xml += '  <channel>\n';
    xml += '    <title>RemoteIQ - Remote Jobs in India</title>\n';
    xml += `    <link>${baseUrl}</link>\n`;
    xml += '    <description>Latest remote job opportunities for Indian professionals</description>\n';

    for (const job of jobs) {
      xml += '    <item>\n';
      xml += `      <title>${this.escapeXml(job.title)} at ${this.escapeXml(job.company.name)}</title>\n`;
      xml += `      <link>${baseUrl}/jobs/${job.slug}</link>\n`;
      xml += `      <description>${this.escapeXml(job.description.substring(0, 200))}...</description>\n`;
      xml += `      <pubDate>${job.createdAt.toUTCString()}</pubDate>\n`;
      xml += `      <guid>${baseUrl}/jobs/${job.slug}</guid>\n`;
      xml += '    </item>\n';
    }

    xml += '  </channel>\n';
    xml += '</rss>';

    res.header('Content-Type', 'application/rss+xml');
    res.send(xml);
  });

  /**
   * GET /api/json
   */
  generateJSON = asyncHandler(async (_req: Request, res: Response) => {
    const jobs = await prisma.job.findMany({
      include: {
        company: {
          select: {
            name: true,
            logo: true,
            verified: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const jobsJson = jobs.map((job) => ({
      id: job.id,
      slug: job.slug,
      title: job.title,
      company: job.company.name,
      companyLogo: job.company.logo,
      verified: job.company.verified,
      description: job.description,
      tags: job.tags,
      location: job.location,
      remote: job.remote,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      currency: job.currency,
      featured: job.featured,
      createdAt: job.createdAt,
      url: `https://remoteiq.in/jobs/${job.slug}`,
    }));

    res.json(jobsJson);
  });

  /**
   * GET /api/txt
   */
  generateTXT = asyncHandler(async (_req: Request, res: Response) => {
    const jobs = await prisma.job.findMany({
      include: {
        company: {
          select: {
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const baseUrl = 'https://remoteiq.in';

    let txt = 'RemoteIQ - Remote Jobs in India\n';
    txt += '='.repeat(50) + '\n\n';

    for (const job of jobs) {
      txt += `${job.title} at ${job.company.name}\n`;
      txt += `${baseUrl}/jobs/${job.slug}\n`;
      txt += `Tags: ${job.tags.join(', ')}\n`;
      if (job.salaryMin && job.salaryMax) {
        txt += `Salary: ${job.salaryMin}-${job.salaryMax} ${job.currency}\n`;
      }
      txt += `Posted: ${job.createdAt.toLocaleDateString()}\n`;
      txt += '-'.repeat(50) + '\n\n';
    }

    res.header('Content-Type', 'text/plain');
    res.send(txt);
  });

  private escapeXml(unsafe: string): string {
    return unsafe
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}

export const sitemapController = new SitemapController();
