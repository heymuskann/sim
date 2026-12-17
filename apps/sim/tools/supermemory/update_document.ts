import { toStringOrNull } from '@sim/utils/coerce'
import { toRecord } from '@sim/utils/object'
import { UserFailure } from '@/lib/core/errors/user-failure'
import { ErrorExtractorId } from '@/tools/error-extractors'
import {
  SUPERMEMORY_NAMESPACE_OUTPUT,
  type SupermemoryUpdateDocumentParams,
  type SupermemoryWriteResponse,
} from '@/tools/supermemory/types'
import {
  parseSupermemoryObject,
  requiredSupermemoryDocumentId,
  resolveSupermemoryNamespace,
  SUPERMEMORY_METADATA_EXAMPLE,
  supermemoryCallNamespace,
  supermemoryDocumentUrl,
  supermemoryHeaders,
  supermemoryOAuth,
  supermemoryScopeParams,
} from '@/tools/supermemory/utils'
import type { ToolConfig } from '@/tools/types'

/** The id this call addresses, shared by the request and its dry run. */
function updateDocumentId(params: SupermemoryUpdateDocumentParams): string {
  return requiredSupermemoryDocumentId(
    params,
    resolveSupermemoryNamespace(params),
    params.documentId
  )
}

/**
 * Changes a saved document. New content replaces the old and is processed again; fields left out
 * stay as they are.
 * @see https://supermemory.ai/docs/v5/api-reference/ingest/update-document
 */
export const supermemoryUpdateDocumentTool: ToolConfig<
  SupermemoryUpdateDocumentParams,
  SupermemoryWriteResponse
> = {
  id: 'supermemory_update_document',
  name: 'supermemory Update Document',
  description:
    'Change a saved document when its source changes. New content replaces the old and is processed again; anything left blank stays as it is.',
  version: '1.0.0',
  effect: 'write',
  oauth: supermemoryOAuth,
  errorExtractor: ErrorExtractorId.SUPERMEMORY_ERRORS,
  params: {
    ...supermemoryScopeParams,
    documentId: {
      type: 'string',
      required: true,
      visibility: 'user-or-llm',
      description:
        'ID of the document to change, as you gave it when adding or as Add document returned it',
    },
    content: {
      type: 'string',
      required: false,
      visibility: 'user-or-llm',
      description: 'New content that replaces the old: plain text, a transcript, or a URL',
    },
    metadata: {
      type: 'json',
      required: false,
      visibility: 'user-or-llm',
      description: `Metadata keys to add or change, such as ${SUPERMEMORY_METADATA_EXAMPLE}. Keys you leave out keep their values.`,
    },
    dreaming: {
      type: 'string',
      required: false,
      visibility: 'user-only',
      description:
        'Processing mode: dynamic (default) groups related documents before forming memories; instant processes this document on its own right away',
    },
  },
  request: {
    modelInput: {
      mode: 'project',
      select: (params) => ({ content: params.content }),
    },
    url: (params) =>
      supermemoryDocumentUrl(resolveSupermemoryNamespace(params), updateDocumentId(params)),
    method: 'PATCH',
    headers: (params) => supermemoryHeaders(params.accessToken),
    body: (params) => {
      const metadata = parseSupermemoryObject(
        params.metadata,
        'Metadata',
        SUPERMEMORY_METADATA_EXAMPLE
      )
      if (!params.content && !metadata) {
        throw new UserFailure('Give new content or metadata to update the document')
      }
      return {
        ...(params.content ? { content: params.content } : {}),
        ...(metadata ? { metadata } : {}),
        ...(params.dreaming ? { dreaming: params.dreaming } : {}),
      }
    },
  },
  dryRunOutput: (params) => ({
    namespace: resolveSupermemoryNamespace(params),
    id: updateDocumentId(params),
  }),
  transformResponse: async (response, params) => {
    const data = toRecord(await response.json())
    return {
      success: true,
      output: {
        namespace: supermemoryCallNamespace(params),
        id: toStringOrNull(data.id) ?? '',
        status: toStringOrNull(data.status) ?? 'unknown',
      },
    }
  },
  outputs: {
    namespace: SUPERMEMORY_NAMESPACE_OUTPUT,
    id: { type: 'string', description: 'ID of the changed document' },
    status: {
      type: 'string',
      description:
        'Processing state after the request: queued when new work was queued, otherwise the current state (extracting, chunking, embedding, indexing, done, failed, or unknown)',
    },
  },
}
