import OpenAI from 'openai';
import { config } from '../config';
import { prisma } from '../lib/prisma';
import { vectorClient } from '../lib/vectorClient';
import { logger } from '../lib/logger';
import { AppError } from '../middlewares/error.middleware';
import { MatchResult } from '../types';

export class MatchService {
  private openai: OpenAI | null = null;

  constructor() {
    if (config.openai.apiKey) {
      this.openai = new OpenAI({ apiKey: config.openai.apiKey });
    } else {
      logger.warn('OpenAI API key not configured, AI features will use mock mode');
    }
  }

  /**
   * Generate embedding for text using OpenAI
   */
  private async generateEmbedding(text: string): Promise<number[]> {
    if (!this.openai) {
      // Return mock embedding for testing
      logger.debug('Generating mock embedding');
      return Array(1536).fill(0).map(() => Math.random());
    }

    try {
      const response = await this.openai.embeddings.create({
        model: 'text-embedding-ada-002',
        input: text,
      });

      return response.data[0].embedding;
    } catch (error) {
      logger.error('Failed to generate embedding:', error);
      throw new AppError(500, 'Failed to generate embedding');
    }
  }

  /**
   * Index a job in vector database
   */
  async indexJob(job: any): Promise<void> {
    const text = `${job.title} ${job.description} ${job.tags.join(' ')}`;
    const embedding = await this.generateEmbedding(text);

    await vectorClient.upsert(`job_${job.id}`, embedding, {
      id: job.id,
      title: job.title,
      type: 'job',
    });

    // Update job with vector ID
    await prisma.job.update({
      where: { id: job.id },
      data: { vectorId: `job_${job.id}` },
    });

    logger.info(`Indexed job: ${job.id}`);
  }

  /**
   * Index a candidate in vector database
   */
  async indexCandidate(candidate: any): Promise<void> {
    const text = `${candidate.skills.join(' ')} ${candidate.bio || ''} ${candidate.experience || ''}`;
    const embedding = await this.generateEmbedding(text);

    await vectorClient.upsert(`candidate_${candidate.id}`, embedding, {
      id: candidate.id,
      type: 'candidate',
    });

    // Update candidate with vector ID
    await prisma.candidate.update({
      where: { id: candidate.id },
      data: { vectorId: `candidate_${candidate.id}` },
    });

    logger.info(`Indexed candidate: ${candidate.id}`);
  }

  /**
   * Find matching candidates for a job
   */
  async findMatchingCandidates(jobId: string, topK = 10): Promise<MatchResult[]> {
    // Get job
    const job = await prisma.job.findUnique({
      where: { id: jobId },
    });

    if (!job) {
      throw new AppError(404, 'Job not found');
    }

    // Generate job embedding
    const jobText = `${job.title} ${job.description} ${job.tags.join(' ')}`;
    const jobEmbedding = await this.generateEmbedding(jobText);

    // Query vector database
    const results = await vectorClient.query(jobEmbedding, topK);

    // Filter only candidate results
    const candidateResults = results.filter((r) => r.id.startsWith('candidate_'));

    // Get candidate details
    const candidateIds = candidateResults.map((r) => r.id.replace('candidate_', ''));
    const candidates = await prisma.candidate.findMany({
      where: { id: { in: candidateIds } },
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

    // Generate match results with AI reasoning
    const matches: MatchResult[] = await Promise.all(
      candidateResults.map(async (result) => {
        const candidateId = result.id.replace('candidate_', '');
        const candidate = candidates.find((c) => c.id === candidateId);

        if (!candidate) {
          return null;
        }

        // Generate match reason using AI
        const reason = await this.generateMatchReason(job, candidate);

        return {
          candidateId: candidate.id,
          score: result.score,
          reason,
          candidate: {
            id: candidate.id,
            name: candidate.user.name,
            skills: candidate.skills,
            aiSummary: candidate.aiSummary || undefined,
          },
        };
      })
    );

    return matches.filter((m) => m !== null) as MatchResult[];
  }

  /**
   * Generate match reason using LLM
   */
  private async generateMatchReason(job: any, candidate: any): Promise<string> {
    if (!this.openai) {
      return 'Skills match job requirements';
    }

    try {
      const prompt = `Given this job:
Title: ${job.title}
Requirements: ${job.description}
Skills needed: ${job.tags.join(', ')}

And this candidate:
Skills: ${candidate.skills.join(', ')}
Experience: ${candidate.experience || 'Not specified'}

Explain in 1-2 sentences why this candidate is a good match for this job.`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 100,
        temperature: 0.7,
      });

      return response.choices[0]?.message?.content || 'Skills match job requirements';
    } catch (error) {
      logger.error('Failed to generate match reason:', error);
      return 'Skills match job requirements';
    }
  }

  /**
   * Find matching jobs for a job description
   */
  async findMatchingCandidatesForDescription(jobDescription: string, topK = 10): Promise<MatchResult[]> {
    // Generate embedding for job description
    const jobEmbedding = await this.generateEmbedding(jobDescription);

    // Query vector database
    const results = await vectorClient.query(jobEmbedding, topK);

    // Filter only candidate results
    const candidateResults = results.filter((r) => r.id.startsWith('candidate_'));

    // Get candidate details
    const candidateIds = candidateResults.map((r) => r.id.replace('candidate_', ''));
    const candidates = await prisma.candidate.findMany({
      where: { id: { in: candidateIds } },
      include: {
        user: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // Map to match results
    const matches: MatchResult[] = candidateResults.map((result) => {
      const candidateId = result.id.replace('candidate_', '');
      const candidate = candidates.find((c) => c.id === candidateId);

      if (!candidate) {
        return null;
      }

      return {
        candidateId: candidate.id,
        score: result.score,
        reason: 'Skills align with job requirements',
        candidate: {
          id: candidate.id,
          name: candidate.user.name,
          skills: candidate.skills,
          aiSummary: candidate.aiSummary || undefined,
        },
      };
    }).filter((m) => m !== null) as MatchResult[];

    return matches;
  }
}

export const matchService = new MatchService();
