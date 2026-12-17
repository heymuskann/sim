import { toRecord } from '@sim/utils/object'
import { UserFailure } from '@/lib/core/errors/user-failure'
import { ErrorExtractorId } from '@/tools/error-extractors'
import {
  SUPERMEMORY_NAMESPACE_OUTPUT,
  type SupermemorySetProfileBucketsParams,
  type SupermemorySetProfileBucketsResponse,
} from '@/tools/supermemory/types'
import {
  parseSupermemoryObject,
  resolveSupermemoryNamespace,
  supermemoryCallNamespace,
  supermemoryHeaders,
  supermemoryOAuth,
  supermemoryScopeParams,
  supermemoryUrl,
} from '@/tools/supermemory/utils'
import type { ToolConfig } from '@/tools/types'

const BUCKETS_EXAMPLE = '{"travel": "Trips, destinations and travel preferences"}'

/** The documented number of buckets one call may set. */
const MAX_BUCKETS = 50

/** The definitions to send: 1 to 50 buckets, each described in text. */
function bucketDefinitions(value: unknown): Record<string, string> {
  const definitions = parseSupermemoryObject(value, 'Bucket definitions', BUCKETS_EXAMPLE)
  const entries = Object.entries(definitions ?? {})
  if (entries.length === 0) {
    throw new UserFailure(`Bucket definitions need at least one bucket, such as ${BUCKETS_EXAMPLE}`)
  }
  if (entries.length > MAX_BUCKETS) {
    throw new UserFailure(`Bucket definitions: at most ${MAX_BUCKETS} buckets at a time`)
  }
  for (const [name, description] of entries) {
    if (typeof description !== 'string') {
      throw new UserFailure(`Bucket "${name}" needs a text description, such as ${BUCKETS_EXAMPLE}`)
    }
  }
  return Object.fromEntries(entries) as Record<string, string>
}

/**
 * Adds or updates a namespace's own profile buckets, the topic sections its profile sorts memories
 * into. Buckets left out stay as they are, and organization-wide buckets can't be changed here.
 * @see https://supermemory.ai/docs/v5/api-reference/profiles/add-or-update-profile-buckets
 */
export const supermemorySetProfileBucketsTool: ToolConfig<
  SupermemorySetProfileBucketsParams,
  SupermemorySetProfileBucketsResponse
> = {
  id: 'supermemory_set_profile_buckets',
  name: 'supermemory Set Profile Buckets',
  description:
    'Add or update the topic buckets a namespace profile sorts memories into, each with a description that guides which memories belong in it. Buckets left out stay as they are.',
  version: '1.0.0',
  effect: 'write',
  oauth: supermemoryOAuth,
  errorExtractor: ErrorExtractorId.SUPERMEMORY_ERRORS,
  params: {
    ...supermemoryScopeParams,
    bucketDefinitions: {
      type: 'json',
      required: true,
      visibility: 'user-only',
      description: `Bucket names mapped to what belongs in each, such as ${BUCKETS_EXAMPLE}. Names use lowercase letters, numbers, hyphens and underscores, start with a letter or number, and run up to 64 characters; static and dynamic are taken.`,
    },
  },
  request: {
    url: (params) => supermemoryUrl(resolveSupermemoryNamespace(params), 'profile/buckets'),
    method: 'PUT',
    headers: (params) => supermemoryHeaders(params.accessToken),
    body: (params) => ({ buckets: bucketDefinitions(params.bucketDefinitions) }),
  },
  dryRunOutput: (params) => ({ namespace: resolveSupermemoryNamespace(params) }),
  transformResponse: async (response, params) => {
    const data = toRecord(await response.json())
    const definitions: Record<string, string> = {}
    for (const [name, description] of Object.entries(toRecord(data.buckets))) {
      if (typeof description === 'string') definitions[name] = description
    }
    return {
      success: true,
      output: { namespace: supermemoryCallNamespace(params), definitions },
    }
  },
  outputs: {
    namespace: SUPERMEMORY_NAMESPACE_OUTPUT,
    definitions: {
      type: 'json',
      description:
        'Every bucket this namespace profile now uses, keyed by name with its description, including organization-wide buckets',
    },
  },
}
