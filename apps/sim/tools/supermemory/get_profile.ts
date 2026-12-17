import { toRecord } from '@sim/utils/object'
import { ErrorExtractorId } from '@/tools/error-extractors'
import {
  SUPERMEMORY_MEMORY_PROPERTIES,
  SUPERMEMORY_NAMESPACE_OUTPUT,
  type SupermemoryGetProfileParams,
  type SupermemoryGetProfileResponse,
  type SupermemoryProfileMemory,
} from '@/tools/supermemory/types'
import {
  mapSupermemoryMemories,
  parseSupermemoryList,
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

const isMarkdown = (params: SupermemoryGetProfileParams | undefined) =>
  params?.format === 'markdown'

/**
 * Reads the profile supermemory keeps for a namespace. A documented read, sent as a POST. The
 * Markdown format sends `Accept: text/markdown` and returns the profile as one text block.
 * @see https://supermemory.ai/docs/recall/user-profiles
 */
export const supermemoryGetProfileTool: ToolConfig<
  SupermemoryGetProfileParams,
  SupermemoryGetProfileResponse
> = {
  id: 'supermemory_get_profile',
  name: 'supermemory Get Profile',
  description:
    'Get the profile supermemory keeps for a namespace: lasting facts, recent context, and topic buckets such as preferences, with no search query needed. Can return it as Markdown, ready for a prompt.',
  version: '1.0.0',
  effect: 'read',
  oauth: supermemoryOAuth,
  errorExtractor: ErrorExtractorId.SUPERMEMORY_ERRORS,
  timeoutParamIsDeadline: true,
  params: {
    ...supermemoryScopeParams,
    format: {
      type: 'string',
      required: false,
      visibility: 'user-only',
      description:
        'json (default) returns static, dynamic and buckets as lists; markdown returns the whole profile as one Markdown text',
    },
    buckets: {
      type: 'string',
      required: false,
      visibility: 'user-only',
      description:
        'Bucket names to include, separated by commas, such as preferences, travel. Leave blank for every bucket.',
    },
    filter: {
      type: 'json',
      required: false,
      visibility: 'user-only',
      description: `Metadata filter for the memories the profile uses, such as ${SUPERMEMORY_FILTER_EXAMPLE}`,
    },
    timeout: {
      type: 'number',
      required: false,
      visibility: 'user-only',
      description:
        'Longest wait in milliseconds. Inside a live chat, set a short one and wire the error path so the agent answers without memory when the profile is slow.',
    },
  },
  request: {
    url: (params) => supermemoryUrl(resolveSupermemoryNamespace(params), 'profile'),
    method: 'POST',
    headers: (params) =>
      supermemoryHeaders(
        params.accessToken,
        isMarkdown(params) ? 'text/markdown' : 'application/json'
      ),
    body: (params) => {
      const buckets = parseSupermemoryList(params.buckets)
      const filter = parseSupermemoryObject(params.filter, 'Filter', SUPERMEMORY_FILTER_EXAMPLE)
      return {
        ...(buckets.length > 0 ? { buckets } : {}),
        ...(filter ? { filter } : {}),
      }
    },
  },
  transformResponse: async (response, params) => {
    const namespace = supermemoryCallNamespace(params)
    if (isMarkdown(params)) {
      return { success: true, output: { namespace, markdown: await response.text() } }
    }
    const profile = toRecord(toRecord(await response.json()).profile)
    const buckets: Record<string, SupermemoryProfileMemory[]> = {}
    for (const [name, memories] of Object.entries(toRecord(profile.buckets))) {
      buckets[name] = mapSupermemoryMemories(memories)
    }
    return {
      success: true,
      output: {
        namespace,
        static: mapSupermemoryMemories(profile.static),
        dynamic: mapSupermemoryMemories(profile.dynamic),
        buckets,
      },
    }
  },
  outputs: {
    namespace: SUPERMEMORY_NAMESPACE_OUTPUT,
    static: {
      type: 'array',
      description: 'Lasting facts about the subject, such as identity or long-term preferences',
      items: { type: 'object', properties: SUPERMEMORY_MEMORY_PROPERTIES },
      optional: true,
    },
    dynamic: {
      type: 'array',
      description:
        'Recent or changing context, such as current goals and projects. Individual memories start with a [YYYY-MM-DD] date',
      items: { type: 'object', properties: SUPERMEMORY_MEMORY_PROPERTIES },
      optional: true,
    },
    buckets: {
      type: 'json',
      description:
        'Topic sections keyed by bucket name, such as the built-in preferences bucket, each a list of {id, memory} entries',
      optional: true,
    },
    markdown: {
      type: 'string',
      description: 'The whole profile as Markdown, when the format is markdown',
      optional: true,
    },
  },
}
