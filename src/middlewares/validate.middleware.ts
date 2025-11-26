import { Request, Response, NextFunction } from 'express';
import { z, ZodSchema } from 'zod';

/**
 * Middleware factory to validate request body against Zod schema
 */
export function validate(schema: ZodSchema) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.body = await schema.parseAsync(req.body);
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Middleware factory to validate query params
 */
export function validateQuery(schema: ZodSchema) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.query = await schema.parseAsync(req.query);
      next();
    } catch (error) {
      next(error);
    }
  };
}

// Common validation schemas
export const schemas = {
  signup: z.object({
    name: z.string().min(2).max(100),
    email: z.string().email(),
    password: z.string().min(8).max(100),
    role: z.enum(['candidate', 'employer']),
    username: z
      .string()
      .regex(/^[a-z0-9._-]{3,30}$/)
      .transform((val) => val.toLowerCase())
      .optional(),
  }),
  
  login: z.object({
    email: z.string().email(),
    password: z.string(),
  }),
  
  createJob: z.object({
    title: z.string().min(5).max(200),
    description: z.string().min(50),
    requirements: z.string().optional(),
    benefits: z.string().optional(),
    employmentType: z.enum(['full-time', 'part-time', 'contract', 'internship']),
    primaryTag: z.string().min(1).max(50),
    tags: z.array(z.string().min(1).max(50)).min(1).max(25),
    salaryMin: z.number().int().positive(),
    salaryMax: z.number().int().positive(),
    currency: z.literal('INR').default('INR'),
    location: z.string().optional(),
    locationType: z.enum(['worldwide', 'restricted']).default('worldwide'),
    regions: z.array(z.string()).optional(),
    countries: z.array(z.string()).optional(),
    remote: z.boolean().default(true),
    applyUrl: z.string().url().optional(),
    applyEmail: z.string().email().optional(),
    companyName: z.string().min(2).max(200),
    companyTwitter: z.string().optional(),
    companyPrivateEmail: z.string().email(),
    invoiceEmail: z.string().email().optional(),
    invoiceAddress: z.string().min(5),
    invoiceNotes: z.string().max(1000).optional(),
    feedback: z.string().max(2000).optional(),
    promotionOptions: z.record(z.string(), z.boolean()).optional(),
    status: z.enum(['draft', 'published']).default('draft'),
  }).superRefine((data, ctx) => {
    if (!data.applyUrl && !data.applyEmail) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Either applyUrl or applyEmail is required',
        path: ['applyUrl'],
      });
    }

    if (data.applyUrl && !data.applyUrl.startsWith('https://')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Apply URL must start with https://',
        path: ['applyUrl'],
      });
    }

    if (data.salaryMin >= data.salaryMax) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'salaryMin must be less than salaryMax',
        path: ['salaryMin'],
      });
    }
  }),
  
  updateJob: z.object({
    title: z.string().min(5).max(200).optional(),
    description: z.string().min(50).optional(),
    requirements: z.string().optional(),
    benefits: z.string().optional(),
    employmentType: z.enum(['full-time', 'part-time', 'contract', 'internship']).optional(),
    primaryTag: z.string().min(1).max(50).optional(),
    tags: z.array(z.string().min(1).max(50)).min(1).max(25).optional(),
    salaryMin: z.number().int().positive().optional(),
    salaryMax: z.number().int().positive().optional(),
    currency: z.literal('INR').optional(),
    location: z.string().optional(),
    locationType: z.enum(['worldwide', 'restricted']).optional(),
    regions: z.array(z.string()).optional(),
    countries: z.array(z.string()).optional(),
    remote: z.boolean().optional(),
    applyUrl: z.string().url().optional(),
    applyEmail: z.string().email().optional(),
    companyName: z.string().min(2).max(200).optional(),
    companyTwitter: z.string().optional(),
    companyPrivateEmail: z.string().email().optional(),
    invoiceEmail: z.string().email().optional(),
    invoiceAddress: z.string().min(5).optional(),
    invoiceNotes: z.string().max(1000).optional(),
    feedback: z.string().max(2000).optional(),
    promotionOptions: z.record(z.string(), z.boolean()).optional(),
    status: z.enum(['draft', 'published']).optional(),
  }),
  
  apply: z.object({
    jobId: z.string().uuid(),
    coverLetter: z.string().max(2000).optional(),
    resumeUrl: z.string().url().optional(),
  }),
  
  createCandidate: z.object({
    skills: z.array(z.string()).min(1),
    bio: z.string().max(1000).optional(),
    experience: z.string().optional(),
    resumeUrl: z.string().url().optional(),
  }),
  
  match: z.object({
    jobId: z.string().uuid().optional(),
    jobDescription: z.string().min(50).optional(),
  }).refine(data => data.jobId || data.jobDescription, {
    message: 'Either jobId or jobDescription must be provided',
  }),

  updateUsername: z.object({
    username: z
      .string()
      .regex(/^[a-z0-9._-]{3,30}$/)
      .transform((val) => val.toLowerCase()),
  }),
};
