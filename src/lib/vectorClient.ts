import { config } from '../config';
import { logger } from './logger';

export interface VectorResult {
  id: string;
  score: number;
  metadata?: Record<string, unknown>;
}

export interface VectorClient {
  upsert(id: string, vector: number[], metadata?: Record<string, unknown>): Promise<void>;
  query(vector: number[], topK: number): Promise<VectorResult[]>;
  delete(id: string): Promise<void>;
}

/**
 * Mock Vector Client for testing without external dependencies
 */
class MockVectorClient implements VectorClient {
  private vectors: Map<string, { vector: number[]; metadata?: Record<string, unknown> }> = new Map();

  async upsert(id: string, vector: number[], metadata?: Record<string, unknown>): Promise<void> {
    this.vectors.set(id, { vector, metadata });
    logger.debug(`Mock vector upserted: ${id}`);
  }

  async query(vector: number[], topK: number): Promise<VectorResult[]> {
    const results: VectorResult[] = [];
    
    for (const [id, data] of this.vectors.entries()) {
      // Simple cosine similarity
      const score = this.cosineSimilarity(vector, data.vector);
      results.push({ id, score, metadata: data.metadata });
    }
    
    // Sort by score descending and take topK
    return results.sort((a, b) => b.score - a.score).slice(0, topK);
  }

  async delete(id: string): Promise<void> {
    this.vectors.delete(id);
    logger.debug(`Mock vector deleted: ${id}`);
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) return 0;
    
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    
    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }
}

/**
 * Pinecone Vector Client
 */
class PineconeVectorClient implements VectorClient {
  async upsert(_id: string, _vector: number[], _metadata?: Record<string, unknown>): Promise<void> {
    // TODO: Implement Pinecone integration
    logger.warn('Pinecone integration not implemented, using mock mode');
    throw new Error('Pinecone not implemented');
  }

  async query(_vector: number[], _topK: number): Promise<VectorResult[]> {
    logger.warn('Pinecone integration not implemented, using mock mode');
    throw new Error('Pinecone not implemented');
  }

  async delete(_id: string): Promise<void> {
    logger.warn('Pinecone integration not implemented, using mock mode');
    throw new Error('Pinecone not implemented');
  }
}

/**
 * Factory to create appropriate vector client based on config
 */
export function createVectorClient(): VectorClient {
  const provider = config.vector.provider;
  
  logger.info(`Initializing vector client: ${provider}`);
  
  switch (provider) {
    case 'pinecone':
      if (config.vector.pinecone.apiKey) {
        return new PineconeVectorClient();
      }
      logger.warn('Pinecone API key not found, falling back to mock');
      return new MockVectorClient();
      
    case 'supabase':
      logger.warn('Supabase vector not implemented, using mock');
      return new MockVectorClient();
      
    case 'qdrant':
      logger.warn('Qdrant not implemented, using mock');
      return new MockVectorClient();
      
    case 'mock':
    default:
      return new MockVectorClient();
  }
}

// Singleton instance
export const vectorClient = createVectorClient();
