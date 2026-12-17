import { toNumberOrNull } from '@sim/utils/coerce'
import { toArray, toRecord } from '@sim/utils/object'
import { ErrorExtractorId } from '@/tools/error-extractors'
import {
  SUPERMEMORY_NAMESPACE_OUTPUT,
  SUPERMEMORY_SEARCH_RESULT_PROPERTIES,
  type SupermemorySearchParams,
  type SupermemorySearchResponse,
} from '@/tools/supermemory/types'
import {
  mapSupermemorySearchResult,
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
 * Searches a namespace's memories and source passages. A documented read, sent as a POST. Mode,
 * limit and threshold always go out, so a run never depends on a server default changing.
 * @see https://supermemory.ai/docs/recall/search
 */
export const supermemorySearchTool: ToolConfig<SupermemorySearchParams, SupermemorySearchResponse> =
  {
    id: 'supermemory_search',
    name: 'supermemory Search Memories',
    description:
      'Search memories and source passages with a question or phrase and get the most relevant ones back. In person scope it searches only that person.',
    version: '1.0.0',
    effect: 'read',
    oauth: supermemoryOAuth,
    errorExtractor: ErrorExtractorId.SUPERMEMORY_ERRORS,
    timeoutParamIsDeadline: true,
    params: {
      ...supermemoryScopeParams,
      query: {
        type: 'string',
        required: true,
        visibility: 'user-or-llm',
        description:
          'Question, topic, or phrase to find context for, such as "What does this customer prefer for delivery?"',
      },
      searchMode: {
        type: 'string',
        required: false,
        visibility: 'user-or-llm',
        description:
          'What to search: hybrid (default) returns memories and source passages, memories returns learned facts only, chunks returns source passages only',
      },
      limit: {
        type: 'number',
        required: false,
        visibility: 'user-or-llm',
        description: 'Maximum number of results, from 1 to 100 (defaults to 10)',
      },
      threshold: {
        type: 'number',
        required: false,
        visibility: 'user-or-llm',
        description:
          'Minimum relevance score from 0 to 1 (defaults to 0.3). Raise it for fewer, closer matches; lower it for more results.',
      },
      filter: {
        type: 'json',
        required: false,
        visibility: 'user-only',
        description: `Metadata filter, such as ${SUPERMEMORY_FILTER_EXAMPLE}`,
      },
      timeout: {
        type: 'number',
        required: false,
        visibility: 'user-only',
        description:
          'Longest wait in milliseconds. Inside a live chat, set a short one and wire the error path so the agent answers without memory when search is slow.',
      },
    },
    request: {
      modelInput: {
        mode: 'project',
        select: (params) => ({ query: params.query }),
      },
      url: (params) => supermemoryUrl(resolveSupermemoryNamespace(params), 'search'),
      method: 'POST',
      headers: (params) => supermemoryHeaders(params.accessToken),
      body: (params) => {
        const filter = parseSupermemoryObject(params.filter, 'Filter', SUPERMEMORY_FILTER_EXAMPLE)
        return {
          query: params.query,
          searchMode: params.searchMode || 'hybrid',
          limit: toNumberOrNull(params.limit) ?? 10,
          threshold: toNumberOrNull(params.threshold) ?? 0.3,
          ...(filter ? { filter } : {}),
        }
      },
    },
    transformResponse: async (response, params) => {
      const data = toRecord(await response.json())
      return {
        success: true,
        output: {
          namespace: supermemoryCallNamespace(params),
          results: toArray(data.results).map(mapSupermemorySearchResult),
          searchTime: toNumberOrNull(data.searchTime) ?? 0,
        },
      }
    },
    outputs: {
      namespace: SUPERMEMORY_NAMESPACE_OUTPUT,
      results: {
        type: 'array',
        description: 'Matching memories and source passages, most relevant first',
        items: { type: 'object', properties: SUPERMEMORY_SEARCH_RESULT_PROPERTIES },
      },
      searchTime: { type: 'number', description: 'Server-side search time in milliseconds' },
    },
  }
