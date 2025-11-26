import { User } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export interface AuthPayload {
  userId: string;
  role: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface JobFilters {
  q?: string;
  category?: string;
  tags?: string[];
  location?: string;
  salaryMin?: number;
  remote?: boolean;
}

export interface MatchResult {
  candidateId: string;
  score: number;
  reason: string;
  candidate: {
    id: string;
    name: string;
    skills: string[];
    aiSummary?: string;
  };
}
