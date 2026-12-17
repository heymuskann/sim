import { toBooleanOrNull, toNumberOrNull } from '@sim/utils/coerce'
import { toArray, toRecord } from '@sim/utils/object'
import { ErrorExtractorId } from '@/tools/error-extractors'
import {
  SUPERMEMORY_DOCUMENT_PROPERTIES,
  SUPERMEMORY_NAMESPACE_OUTPUT,
  type SupermemoryListDocumentsParams,
  type SupermemoryListDocumentsResponse,
} from '@/tools/supermemory/types'
import {
  mapSupermemoryDocument,
  parseSupermemoryObject,
  resolveSupermemoryNamespace,
  SUPERMEMORY_FILTER_EXAMPLE,
  supermemoryCallNamespace,
  supermemoryHeaders,
  supermemoryOAuth,
  supermemoryScopeParams,
  supermemoryUrl,
} from '@/tools/supermemory/utils'
import type { ToolConfig } from '@/tools/types'

/**
 * Lists the documents saved in a namespace, newest first by default. A documented read, sent as
 * a POST so a metadata filter can go in the body.
 * @see https://supermemory.ai/docs/v5/api-reference/content-management/list-resources
 */
export const supermemoryListDocumentsTool: ToolConfig<
  SupermemoryListDocumentsParams,
  SupermemoryListDocumentsResponse
> = {
  id: 'supermemory_list_documents',
  name: 'supermemory List Documents',
  description:
    'List the documents saved in a namespace, newest first, with the processing state of each and how many memories came from it.',
  version: '1.0.0',
  effect: 'read',
  oauth: supermemoryOAuth,
  errorExtractor: ErrorExtractorId.SUPERMEMORY_ERRORS,
  params: {
    ...supermemoryScopeParams,
    filter: {
      type: 'json',
      required: false,
      visibility: 'user-only',
      description: `Metadata filter, such as ${SUPERMEMORY_FILTER_EXAMPLE}`,
    },
    page: {
      type: 'number',
      required: false,
      visibility: 'user-or-llm',
      description: 'Page to return, starting at 1 (defaults to 1)',
    },
    limit: {
      type: 'number',
      required: false,
      visibility: 'user-or-llm',
      description: 'Documents per page, from 1 to 100 (defaults to 10)',
    },
    sort: {
      type: 'string',
      required: false,
      visibility: 'user-or-llm',
      description: 'Sort by createdAt (default) or updatedAt',
    },
    order: {
      type: 'string',
      required: false,
      visibility: 'user-or-llm',
      description: 'desc (default) for newest first, or asc for oldest first',
    },
  },
  request: {
    url: (params) => {
      const query = new URLSearchParams()
      const page = toNumberOrNull(params.page)
      const limit = toNumberOrNull(params.limit)
      if (page !== null) query.set('page', String(page))
      if (limit !== null) query.set('limit', String(limit))
      if (params.sort) query.set('sort', params.sort)
      if (params.order) query.set('order', params.order)
      const url = supermemoryUrl(resolveSupermemoryNamespace(params), 'list/documents')
      return query.size > 0 ? `${url}?${query}` : url
    },
    method: 'POST',
    headers: (params) => supermemoryHeaders(params.accessToken),
    body: (params) => {
      const filter = parseSupermemoryObject(params.filter, 'Filter', SUPERMEMORY_FILTER_EXAMPLE)
      return filter ? { filter } : {}
    },
  },
  transformResponse: async (response, params) => {
    const data = toRecord(await response.json())
    const pagination = toRecord(data.pagination)
    return {
      success: true,
      output: {
        namespace: supermemoryCallNamespace(params),
        documents: toArray(data.documents).map((entry) => {
          const document = toRecord(entry)
          return {
            ...mapSupermemoryDocument(document),
            url: typeof document.url === 'string' ? document.url : null,
            memoryCount: toNumberOrNull(toRecord(document.system).memoryCount),
          }
        }),
        pagination: {
          currentPage: toNumberOrNull(pagination.currentPage) ?? 1,
          totalPages: toNumberOrNull(pagination.totalPages) ?? 0,
          totalItems: toNumberOrNull(pagination.totalItems) ?? 0,
          hasMore: toBooleanOrNull(pagination.hasMore) ?? false,
        },
      },
    }
  },
  outputs: {
    namespace: SUPERMEMORY_NAMESPACE_OUTPUT,
    documents: {
      type: 'array',
      description: 'Documents on this page',
      items: {
        type: 'object',
        properties: {
          ...SUPERMEMORY_DOCUMENT_PROPERTIES,
          url: {
            type: 'string',
            description: 'Source URL or uploaded file link, when there is one',
            nullable: true,
          },
          memoryCount: {
            type: 'number',
            description: 'Number of live memories that came from this document',
            nullable: true,
          },
        },
      },
    },
    pagination: {
      type: 'object',
      description: 'Where this page sits in the full list',
      properties: {
        currentPage: { type: 'number', description: 'This page number, starting at 1' },
        totalPages: { type: 'number', description: 'Pages available at this limit' },
        totalItems: { type: 'number', description: 'Documents that match in total' },
        hasMore: { type: 'boolean', description: 'Whether more documents come after this page' },
      },
    },
  },
}
