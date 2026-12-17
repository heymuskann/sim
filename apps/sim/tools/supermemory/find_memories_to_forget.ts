import { toNumberOrNull } from '@sim/utils/coerce'
import { toRecord } from '@sim/utils/object'
import { ErrorExtractorId } from '@/tools/error-extractors'
import {
  SUPERMEMORY_MEMORY_PROPERTIES,
  SUPERMEMORY_NAMESPACE_OUTPUT,
  type SupermemoryFindMemoriesToForgetParams,
  type SupermemoryFindMemoriesToForgetResponse,
} from '@/tools/supermemory/types'
import {
  mapSupermemoryMemories,
  resolveSupermemoryNamespace,
  supermemoryCallNamespace,
  supermemoryHeaders,
  supermemoryOAuth,
  supermemoryScopeParams,
  supermemoryUrl,
} from '@/tools/supermemory/utils'
import type { ToolConfig } from '@/tools/types'

/**
 * Previews which memories match a description, so a person or a later step can review them before
 * Forget memories removes them by ID. It always sends `dryRun: true`: the semantic route only
 * previews here, and forgetting by the reviewed IDs keeps a second run from picking a different set.
 * @see https://supermemory.ai/docs/v5/api-reference/content-management/forget-memories-semantically
 */
export const supermemoryFindMemoriesToForgetTool: ToolConfig<
  SupermemoryFindMemoriesToForgetParams,
  SupermemoryFindMemoriesToForgetResponse
> = {
  id: 'supermemory_find_memories_to_forget',
  name: 'supermemory Find Memories to Forget',
  description:
    'Find the memories that match a description, such as "my old address", without changing anything. Returns up to 100; after forgetting them, run it again for more. Pass the IDs you keep to Forget memories.',
  version: '1.0.0',
  effect: 'write',
  oauth: supermemoryOAuth,
  errorExtractor: ErrorExtractorId.SUPERMEMORY_ERRORS,
  params: {
    ...supermemoryScopeParams,
    query: {
      type: 'string',
      required: true,
      visibility: 'user-or-llm',
      description: 'What to forget, in plain words, such as "my old address"',
    },
  },
  request: {
    modelInput: {
      mode: 'project',
      select: (params) => ({ query: params.query }),
    },
    url: (params) => supermemoryUrl(resolveSupermemoryNamespace(params), 'memories/semantic'),
    method: 'DELETE',
    headers: (params) => supermemoryHeaders(params.accessToken),
    body: (params) => ({ query: params.query, dryRun: true }),
  },
  dryRunOutput: (params) => ({ namespace: resolveSupermemoryNamespace(params) }),
  transformResponse: async (response, params) => {
    const data = toRecord(await response.json())
    return {
      success: true,
      output: {
        namespace: supermemoryCallNamespace(params),
        count: toNumberOrNull(data.count) ?? 0,
        matches: mapSupermemoryMemories(data.matches),
      },
    }
  },
  outputs: {
    namespace: SUPERMEMORY_NAMESPACE_OUTPUT,
    count: { type: 'number', description: 'Number of memories that match' },
    matches: {
      type: 'array',
      description: 'Memories that match, for review before forgetting them',
      items: { type: 'object', properties: SUPERMEMORY_MEMORY_PROPERTIES },
    },
  },
}
