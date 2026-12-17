import { toStringOrNull } from '@sim/utils/coerce'
import { toRecord } from '@sim/utils/object'
import { ErrorExtractorId } from '@/tools/error-extractors'
import {
  SUPERMEMORY_DOCUMENT_PROPERTIES,
  SUPERMEMORY_NAMESPACE_OUTPUT,
  type SupermemoryGetDocumentParams,
  type SupermemoryGetDocumentResponse,
} from '@/tools/supermemory/types'
import {
  mapSupermemoryDocument,
  requiredSupermemoryDocumentId,
  resolveSupermemoryNamespace,
  supermemoryCallNamespace,
  supermemoryDocumentUrl,
  supermemoryHeaders,
  supermemoryOAuth,
  supermemoryScopeParams,
} from '@/tools/supermemory/utils'
import type { ToolConfig } from '@/tools/types'

/**
 * Reads one saved document with its processing state, for a step that must check whether the
 * document's memories have formed yet.
 * @see https://supermemory.ai/docs/v5/api-reference/content-management/get-document
 */
export const supermemoryGetDocumentTool: ToolConfig<
  SupermemoryGetDocumentParams,
  SupermemoryGetDocumentResponse
> = {
  id: 'supermemory_get_document',
  name: 'supermemory Get Document',
  description:
    'Get one saved document: its content, summary, metadata, and processing state, including whether its memories have formed yet.',
  version: '1.0.0',
  effect: 'read',
  oauth: supermemoryOAuth,
  errorExtractor: ErrorExtractorId.SUPERMEMORY_ERRORS,
  params: {
    ...supermemoryScopeParams,
    documentId: {
      type: 'string',
      required: true,
      visibility: 'user-or-llm',
      description: 'ID of the document, as you gave it when adding or as Add document returned it',
    },
  },
  request: {
    url: (params) => {
      const namespace = resolveSupermemoryNamespace(params)
      return supermemoryDocumentUrl(
        namespace,
        requiredSupermemoryDocumentId(params, namespace, params.documentId)
      )
    },
    method: 'GET',
    headers: (params) => supermemoryHeaders(params.accessToken),
  },
  transformResponse: async (response, params) => {
    const data = toRecord(await response.json())
    return {
      success: true,
      output: {
        namespace: supermemoryCallNamespace(params),
        ...mapSupermemoryDocument(data),
        content: toStringOrNull(data.content),
      },
    }
  },
  outputs: {
    namespace: SUPERMEMORY_NAMESPACE_OUTPUT,
    ...SUPERMEMORY_DOCUMENT_PROPERTIES,
    content: {
      type: 'string',
      description: 'Extracted text, or a temporary download link for an image',
      nullable: true,
    },
  },
}
