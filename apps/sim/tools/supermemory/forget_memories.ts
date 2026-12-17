import { toNumberOrNull } from '@sim/utils/coerce'
import { toRecord } from '@sim/utils/object'
import { ErrorExtractorId } from '@/tools/error-extractors'
import {
  SUPERMEMORY_NAMESPACE_OUTPUT,
  type SupermemoryCountResponse,
  type SupermemoryForgetMemoriesParams,
} from '@/tools/supermemory/types'
import {
  requiredSupermemoryIds,
  resolveSupermemoryNamespace,
  supermemoryCallNamespace,
  supermemoryHeaders,
  supermemoryOAuth,
  supermemoryScopeParams,
  supermemoryUrl,
  throwOnSupermemoryItemErrors,
} from '@/tools/supermemory/utils'
import type { ToolConfig } from '@/tools/types'

/** The documented maximum number of memory IDs per call. */
const MAX_MEMORY_IDS = 500

/**
 * Forgets memories by ID. They leave search and the profile, but the passage they came from can
 * still be found until its document is deleted or updated.
 * @see https://supermemory.ai/docs/v5/api-reference/content-management/forget-memories-by-id
 */
export const supermemoryForgetMemoriesTool: ToolConfig<
  SupermemoryForgetMemoriesParams,
  SupermemoryCountResponse
> = {
  id: 'supermemory_forget_memories',
  name: 'supermemory Forget Memories',
  description:
    'Hides facts from search and recall, keeping their history. The passage they came from can still be found until you delete or update that document. An ID that is missing, already forgotten or in another namespace fails the block.',
  version: '1.0.0',
  effect: 'write',
  oauth: supermemoryOAuth,
  errorExtractor: ErrorExtractorId.SUPERMEMORY_ERRORS,
  params: {
    ...supermemoryScopeParams,
    memoryIds: {
      type: 'string',
      required: true,
      visibility: 'user-or-llm',
      description: `IDs of the memories to forget, separated by commas (up to ${MAX_MEMORY_IDS}), from Find memories to forget, memory results from search (not passages), or the profile (not IDs starting with aggregated_)`,
    },
  },
  request: {
    url: (params) => supermemoryUrl(resolveSupermemoryNamespace(params), 'memories'),
    method: 'DELETE',
    headers: (params) => supermemoryHeaders(params.accessToken),
    body: (params) => ({
      ids: requiredSupermemoryIds(params.memoryIds, 'Memory IDs', MAX_MEMORY_IDS),
    }),
  },
  dryRunOutput: (params) => ({ namespace: resolveSupermemoryNamespace(params) }),
  transformResponse: async (response, params) => {
    const data = toRecord(await response.json())
    throwOnSupermemoryItemErrors(data, 'Forget memories')
    return {
      success: true,
      output: {
        namespace: supermemoryCallNamespace(params),
        count: toNumberOrNull(data.count) ?? 0,
      },
    }
  },
  outputs: {
    namespace: SUPERMEMORY_NAMESPACE_OUTPUT,
    count: { type: 'number', description: 'Number of memories forgotten' },
  },
}
