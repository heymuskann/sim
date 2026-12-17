import { toNumberOrNull, toStringOrNull } from '@sim/utils/coerce'
import { toRecord } from '@sim/utils/object'
import { ErrorExtractorId } from '@/tools/error-extractors'
import {
  SUPERMEMORY_NAMESPACE_OUTPUT,
  type SupermemoryDeleteNamespaceParams,
  type SupermemoryDeleteNamespaceResponse,
} from '@/tools/supermemory/types'
import {
  resolveSupermemoryNamespace,
  supermemoryCallNamespace,
  supermemoryHeaders,
  supermemoryOAuth,
  supermemoryScopeParams,
  supermemoryUrl,
} from '@/tools/supermemory/utils'
import type { ToolConfig } from '@/tools/types'

/**
 * Deletes a namespace with its memories and the documents only it holds; documents shared with
 * another namespace stay. The request has no body and no `moveTo`, so nothing is moved anywhere;
 * any status other than `deleted` fails the block.
 * @see https://supermemory.ai/docs/v5/api-reference/namespaces/delete-namespace
 */
export const supermemoryDeleteNamespaceTool: ToolConfig<
  SupermemoryDeleteNamespaceParams,
  SupermemoryDeleteNamespaceResponse
> = {
  id: 'supermemory_delete_namespace',
  name: 'supermemory Delete Namespace',
  description:
    'Deletes the namespace, its memories and the documents only it holds; documents shared with another namespace are kept. Needs an org admin or owner key with write access. Afterwards, revoke any scoped key made for it.',
  version: '1.0.0',
  effect: 'write',
  oauth: supermemoryOAuth,
  errorExtractor: ErrorExtractorId.SUPERMEMORY_ERRORS,
  params: { ...supermemoryScopeParams },
  request: {
    url: (params) => supermemoryUrl(resolveSupermemoryNamespace(params)),
    method: 'DELETE',
    headers: (params) => supermemoryHeaders(params.accessToken),
  },
  dryRunOutput: (params) => ({ namespace: resolveSupermemoryNamespace(params) }),
  transformResponse: async (response, params) => {
    const data = toRecord(await response.json())
    const status = toStringOrNull(data.status) ?? 'unknown'
    if (status !== 'deleted') {
      throw new Error(`supermemory answered "${status}" instead of deleting the namespace`)
    }
    return {
      success: true,
      output: {
        namespace: supermemoryCallNamespace(params),
        status,
        deletedDocumentsCount: toNumberOrNull(data.deletedDocumentsCount) ?? 0,
        deletedMemoriesCount: toNumberOrNull(data.deletedMemoriesCount) ?? 0,
      },
    }
  },
  outputs: {
    namespace: SUPERMEMORY_NAMESPACE_OUTPUT,
    status: { type: 'string', description: 'deleted when the namespace is gone' },
    deletedDocumentsCount: { type: 'number', description: 'Number of documents deleted' },
    deletedMemoriesCount: { type: 'number', description: 'Number of memories deleted' },
  },
}
