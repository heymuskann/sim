import { toNumberOrNull } from '@sim/utils/coerce'
import { toRecord } from '@sim/utils/object'
import { ErrorExtractorId } from '@/tools/error-extractors'
import {
  SUPERMEMORY_NAMESPACE_OUTPUT,
  type SupermemoryCountResponse,
  type SupermemoryDeleteDocumentsParams,
} from '@/tools/supermemory/types'
import {
  requiredSupermemoryIds,
  resolveSupermemoryNamespace,
  supermemoryCallNamespace,
  supermemoryDocumentId,
  supermemoryHeaders,
  supermemoryOAuth,
  supermemoryScopeParams,
  supermemoryUrl,
  throwOnSupermemoryItemErrors,
} from '@/tools/supermemory/utils'
import type { ToolConfig } from '@/tools/types'

/** The documented maximum number of document IDs per call. */
const MAX_DOCUMENT_IDS = 100

/**
 * Deletes documents for good, with the memories that came from them. Only documents that
 * finished processing can be deleted; the others come back as per-item errors.
 * @see https://supermemory.ai/docs/v5/api-reference/content-management/delete-documents
 */
export const supermemoryDeleteDocumentsTool: ToolConfig<
  SupermemoryDeleteDocumentsParams,
  SupermemoryCountResponse
> = {
  id: 'supermemory_delete_documents',
  name: 'supermemory Delete Documents',
  description:
    'Deletes documents and what was learned from them, for good. Only documents that finished processing can be deleted, and the block fails if any ID cannot be.',
  version: '1.0.0',
  effect: 'write',
  oauth: supermemoryOAuth,
  errorExtractor: ErrorExtractorId.SUPERMEMORY_ERRORS,
  params: {
    ...supermemoryScopeParams,
    documentIds: {
      type: 'string',
      required: true,
      visibility: 'user-or-llm',
      description: `IDs of the documents to delete, separated by commas (up to ${MAX_DOCUMENT_IDS}), as you gave them when adding or as Add document returned them`,
    },
  },
  request: {
    url: (params) => supermemoryUrl(resolveSupermemoryNamespace(params), 'document'),
    method: 'DELETE',
    headers: (params) => supermemoryHeaders(params.accessToken),
    body: (params) => {
      const namespace = resolveSupermemoryNamespace(params)
      const ids = requiredSupermemoryIds(params.documentIds, 'Document IDs', MAX_DOCUMENT_IDS)
      return {
        ids: ids.map((id) => supermemoryDocumentId(params, namespace, id) ?? id),
      }
    },
  },
  dryRunOutput: (params) => ({ namespace: resolveSupermemoryNamespace(params) }),
  transformResponse: async (response, params) => {
    const data = toRecord(await response.json())
    throwOnSupermemoryItemErrors(data, 'Delete documents')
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
    count: { type: 'number', description: 'Number of documents deleted' },
  },
}
