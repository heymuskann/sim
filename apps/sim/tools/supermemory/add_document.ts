import { toStringOrNull } from '@sim/utils/coerce'
import { toRecord } from '@sim/utils/object'
import { dryRunId } from '@/tools/dry-run'
import { ErrorExtractorId } from '@/tools/error-extractors'
import {
  SUPERMEMORY_NAMESPACE_OUTPUT,
  type SupermemoryAddDocumentParams,
  type SupermemoryWriteResponse,
} from '@/tools/supermemory/types'
import {
  parseSupermemoryObject,
  resolveSupermemoryNamespace,
  SUPERMEMORY_METADATA_EXAMPLE,
  supermemoryCallNamespace,
  supermemoryDocumentId,
  supermemoryHeaders,
  supermemoryOAuth,
  supermemoryScopeParams,
  supermemoryUrl,
} from '@/tools/supermemory/utils'
import type { ToolConfig } from '@/tools/types'

const TOOL_ID = 'supermemory_add_document'

/** The id this call sends, shared by the request and its dry run. */
function addDocumentId(params: SupermemoryAddDocumentParams): string | undefined {
  return supermemoryDocumentId(
    params,
    resolveSupermemoryNamespace(params),
    params.documentId,
    TOOL_ID
  )
}

/**
 * Adds content to a namespace. supermemory turns it into memories in the background, and the
 * same document ID again adds to that document, so a retried run never adds a copy.
 * @see https://supermemory.ai/docs/ingestion/add-memories
 */
export const supermemoryAddDocumentTool: ToolConfig<
  SupermemoryAddDocumentParams,
  SupermemoryWriteResponse
> = {
  id: 'supermemory_add_document',
  name: 'supermemory Add Document',
  description:
    'Save text, a conversation, or a URL. supermemory turns it into memories in the background. Reusing a document ID adds to that document, and only what is new gets processed; to replace its content, use Update document.',
  version: '1.0.0',
  effect: 'write',
  oauth: supermemoryOAuth,
  errorExtractor: ErrorExtractorId.SUPERMEMORY_ERRORS,
  params: {
    ...supermemoryScopeParams,
    content: {
      type: 'string',
      required: true,
      visibility: 'user-or-llm',
      description:
        'Content to remember: plain text, a conversation transcript, or a URL to a page supermemory can read',
    },
    documentId: {
      type: 'string',
      required: false,
      visibility: 'user-or-llm',
      description:
        'Your own ID for this content, such as a conversation ID. Reusing it adds to that document instead of making another. Leave blank to get one that stays the same if the run retries.',
    },
    metadata: {
      type: 'json',
      required: false,
      visibility: 'user-or-llm',
      description: `Key-value pairs stored on the document and its memories, such as ${SUPERMEMORY_METADATA_EXAMPLE}. Values can be strings, numbers, booleans, or lists of strings.`,
    },
    date: {
      type: 'string',
      required: false,
      visibility: 'user-or-llm',
      description:
        'When the content is from, in ISO 8601 format such as 2026-01-15. Set it when importing older history.',
    },
    taskType: {
      type: 'string',
      required: false,
      visibility: 'user-only',
      description:
        'Pipeline: memory (default) learns facts and updates the profile; superrag only makes the content searchable as passages, with no memories',
    },
    dreaming: {
      type: 'string',
      required: false,
      visibility: 'user-only',
      description:
        'Processing mode: dynamic (default) groups related documents before forming memories; instant processes this document on its own right away. Use instant only when a later step in the same run reads the new memories or the profile.',
    },
    supportingContext: {
      type: 'string',
      required: false,
      visibility: 'user-only',
      description:
        'Guidance for how memories are extracted in this namespace, such as who is talking and what to focus on (up to 1,500 characters). It stays saved on the namespace.',
    },
  },
  request: {
    modelInput: {
      mode: 'project',
      select: (params) => ({
        content: params.content,
        supportingContext: params.supportingContext,
      }),
    },
    url: (params) => supermemoryUrl(resolveSupermemoryNamespace(params), 'document'),
    method: 'POST',
    headers: (params) => supermemoryHeaders(params.accessToken),
    body: (params) => {
      const id = addDocumentId(params)
      const metadata = parseSupermemoryObject(
        params.metadata,
        'Metadata',
        SUPERMEMORY_METADATA_EXAMPLE
      )
      return {
        content: params.content,
        ...(id ? { id } : {}),
        ...(metadata ? { metadata } : {}),
        ...(params.date ? { date: params.date } : {}),
        ...(params.taskType ? { taskType: params.taskType } : {}),
        ...(params.dreaming ? { dreaming: params.dreaming } : {}),
        ...(params.supportingContext ? { supportingContext: params.supportingContext } : {}),
      }
    },
  },
  dryRunOutput: (params) => ({
    namespace: resolveSupermemoryNamespace(params),
    id: addDocumentId(params) ?? dryRunId('document'),
  }),
  transformResponse: async (response, params) => {
    const data = toRecord(await response.json())
    return {
      success: true,
      output: {
        namespace: supermemoryCallNamespace(params),
        id: (params && addDocumentId(params)) || (toStringOrNull(data.id) ?? ''),
        status: toStringOrNull(data.status) ?? 'unknown',
      },
    }
  },
  outputs: {
    namespace: SUPERMEMORY_NAMESPACE_OUTPUT,
    id: {
      type: 'string',
      description:
        'Document ID: the one this step sent, which Get, Update and Delete documents accept, or the one supermemory assigned when none was sent. In person and workspace scope a sent ID starts with the namespace and a period.',
    },
    status: {
      type: 'string',
      description:
        'Processing state after the request: queued when new work was queued, otherwise the current state (extracting, chunking, embedding, indexing, done, failed, or unknown)',
    },
  },
}
