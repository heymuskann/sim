import type { ToolOutputProperty, ToolResponse } from '@/tools/types'

/** The run identity the executor adds to every tool call; namespaces and derived ids read it. */
interface SupermemoryRunContext {
  workspaceId?: string
  executionId?: string
  blockId?: string
  invocationId?: string
}

export interface SupermemoryScopeParams {
  accessToken?: string
  scope?: string
  /** A run subject from `<start.metadata.subject>`, its JSON text, or an id the builder trusts. */
  person?: unknown
  ns?: string
  _context?: SupermemoryRunContext
}

type SupermemoryDreamingMode = 'dynamic' | 'instant'

/** A JSON object from the block's code field (text) or from an agent (an object). */
type SupermemoryJsonObjectInput = Record<string, unknown> | string

/** A list of ids from the block (comma or line separated text, or a JSON array) or an agent. */
type SupermemoryIdListInput = string | string[]

export interface SupermemoryAddDocumentParams extends SupermemoryScopeParams {
  content: string
  documentId?: string
  metadata?: SupermemoryJsonObjectInput
  date?: string
  taskType?: 'memory' | 'superrag'
  dreaming?: SupermemoryDreamingMode
  supportingContext?: string
}

export interface SupermemoryUpdateDocumentParams extends SupermemoryScopeParams {
  documentId: string
  content?: string
  metadata?: SupermemoryJsonObjectInput
  dreaming?: SupermemoryDreamingMode
}

export interface SupermemorySearchParams extends SupermemoryScopeParams {
  query: string
  searchMode?: 'hybrid' | 'memories' | 'chunks'
  limit?: number
  threshold?: number
  filter?: SupermemoryJsonObjectInput
  timeout?: number
}

export interface SupermemoryGetProfileParams extends SupermemoryScopeParams {
  buckets?: string | string[]
  filter?: SupermemoryJsonObjectInput
  format?: 'json' | 'markdown'
  timeout?: number
}

export interface SupermemoryGetDocumentParams extends SupermemoryScopeParams {
  documentId: string
}

export interface SupermemoryListDocumentsParams extends SupermemoryScopeParams {
  filter?: SupermemoryJsonObjectInput
  page?: number
  limit?: number
  sort?: 'createdAt' | 'updatedAt'
  order?: 'asc' | 'desc'
}

export interface SupermemoryFindMemoriesToForgetParams extends SupermemoryScopeParams {
  query: string
}

export interface SupermemoryForgetMemoriesParams extends SupermemoryScopeParams {
  memoryIds: SupermemoryIdListInput
}

export interface SupermemoryDeleteDocumentsParams extends SupermemoryScopeParams {
  documentIds: SupermemoryIdListInput
}

export type SupermemoryDeleteNamespaceParams = SupermemoryScopeParams

export interface SupermemorySetProfileBucketsParams extends SupermemoryScopeParams {
  bucketDefinitions: SupermemoryJsonObjectInput
}

export interface SupermemorySearchResult {
  id: string
  memory: string | null
  chunk: string | null
  similarity: number
  metadata: Record<string, unknown>
  isLatest: boolean
  isInference: boolean
  system: { createdAt: string | null; updatedAt: string }
}

export interface SupermemoryProfileMemory {
  id: string
  memory: string
}

export interface SupermemoryDocument {
  id: string
  title: string | null
  type: string
  summary: string | null
  metadata: Record<string, unknown>
  status: string
  dreamingStatus: string
  createdAt: string
  updatedAt: string
}

interface SupermemoryListedDocument extends SupermemoryDocument {
  url: string | null
  memoryCount: number | null
}

export interface SupermemoryWriteResponse extends ToolResponse {
  output: { namespace: string; id: string; status: string }
}

export interface SupermemorySearchResponse extends ToolResponse {
  output: { namespace: string; results: SupermemorySearchResult[]; searchTime: number }
}

export interface SupermemoryGetProfileResponse extends ToolResponse {
  output: {
    namespace: string
    static?: SupermemoryProfileMemory[]
    dynamic?: SupermemoryProfileMemory[]
    buckets?: Record<string, SupermemoryProfileMemory[]>
    markdown?: string
  }
}

export interface SupermemoryGetDocumentResponse extends ToolResponse {
  output: SupermemoryDocument & { namespace: string; content: string | null }
}

export interface SupermemoryListDocumentsResponse extends ToolResponse {
  output: {
    namespace: string
    documents: SupermemoryListedDocument[]
    pagination: { currentPage: number; totalPages: number; totalItems: number; hasMore: boolean }
  }
}

export interface SupermemoryFindMemoriesToForgetResponse extends ToolResponse {
  output: { namespace: string; count: number; matches: SupermemoryProfileMemory[] }
}

export interface SupermemoryCountResponse extends ToolResponse {
  output: { namespace: string; count: number }
}

export interface SupermemoryDeleteNamespaceResponse extends ToolResponse {
  output: {
    namespace: string
    status: string
    deletedDocumentsCount: number
    deletedMemoriesCount: number
  }
}

export interface SupermemorySetProfileBucketsResponse extends ToolResponse {
  output: { namespace: string; definitions: Record<string, string> }
}

/** The namespace a call used, so the run log shows which person or name it reached. */
export const SUPERMEMORY_NAMESPACE_OUTPUT = {
  type: 'string',
  description: 'The namespace this call used',
} as const satisfies ToolOutputProperty

/** A memory as a profile section or a forget preview lists it: `{ id, memory }`. */
export const SUPERMEMORY_MEMORY_PROPERTIES = {
  id: {
    type: 'string',
    description:
      'Memory ID, or an ID starting with aggregated_ for a summary built from several memories',
  },
  memory: { type: 'string', description: 'Memory text' },
} as const satisfies Record<string, ToolOutputProperty>

/** One search result, as `POST /ns/{namespace}/search` documents it. */
export const SUPERMEMORY_SEARCH_RESULT_PROPERTIES = {
  id: { type: 'string', description: 'Stable ID of the matching memory or passage' },
  memory: {
    type: 'string',
    description: 'Learned fact or context, for memory results',
    nullable: true,
  },
  chunk: {
    type: 'string',
    description: 'Source passage, for passage results from hybrid or passage search',
    nullable: true,
  },
  similarity: { type: 'number', description: 'Relevance score used for ranking, from 0 to 1' },
  metadata: { type: 'json', description: 'Metadata attached to the result' },
  isLatest: {
    type: 'boolean',
    description:
      'For memory results, whether the memory is its latest version (false for forgotten memories)',
  },
  isInference: {
    type: 'boolean',
    description: 'Whether the memory was inferred rather than stated directly (false for passages)',
  },
  system: {
    type: 'object',
    description: 'Lifecycle timestamps of the result',
    properties: {
      createdAt: {
        type: 'string',
        description: 'ISO 8601 time the result was first created',
        nullable: true,
      },
      updatedAt: { type: 'string', description: 'ISO 8601 time of the latest update' },
    },
  },
} as const satisfies Record<string, ToolOutputProperty>

/** A stored document, as `GET /ns/{namespace}/document/{id}` and the document list return it. */
export const SUPERMEMORY_DOCUMENT_PROPERTIES = {
  id: { type: 'string', description: 'Document ID' },
  title: { type: 'string', description: 'Extracted or given title', nullable: true },
  type: { type: 'string', description: 'Detected source or content type' },
  summary: { type: 'string', description: 'Generated summary, when there is one', nullable: true },
  metadata: { type: 'json', description: 'Metadata stored on the document' },
  status: {
    type: 'string',
    description:
      'Processing state: queued, extracting, chunking, embedding, indexing, done, failed, or unknown',
  },
  dreamingStatus: {
    type: 'string',
    description: 'dreaming while memories are still forming from the document, then done',
  },
  createdAt: { type: 'string', description: 'ISO 8601 time the document was added' },
  updatedAt: { type: 'string', description: 'ISO 8601 time of the latest update' },
} as const satisfies Record<string, ToolOutputProperty>
