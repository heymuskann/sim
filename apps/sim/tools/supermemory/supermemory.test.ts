/**
 * The namespace is supermemory's isolation boundary, so the one function that builds it is the
 * security boundary these tools share: a missing person must never fall back to a shared
 * namespace, and no input may move a call onto another route. The request bodies follow the
 * documented schemas (an empty `buckets` list or an unparsed JSON string changes what comes
 * back), and a delete or forget can fail item by item inside an HTTP 200.
 */
import { jsonResponse } from '@sim/testing'
import { describe, expect, it } from 'vitest'
import { ErrorExtractorId, extractErrorMessage } from '@/tools/error-extractors'
import { supermemoryAddDocumentTool } from '@/tools/supermemory/add_document'
import { supermemoryDeleteDocumentsTool } from '@/tools/supermemory/delete_documents'
import { supermemoryDeleteNamespaceTool } from '@/tools/supermemory/delete_namespace'
import { supermemoryFindMemoriesToForgetTool } from '@/tools/supermemory/find_memories_to_forget'
import { supermemoryForgetMemoriesTool } from '@/tools/supermemory/forget_memories'
import { supermemoryGetDocumentTool } from '@/tools/supermemory/get_document'
import { supermemoryGetProfileTool } from '@/tools/supermemory/get_profile'
import { supermemorySearchTool } from '@/tools/supermemory/search'
import { supermemorySetProfileBucketsTool } from '@/tools/supermemory/set_profile_buckets'
import type { ToolConfig } from '@/tools/types'

const WORKSPACE = '6f1c2b4e-8d3a-4c5b-9e7f-0a1b2c3d4e5f'
const RUN = { workspaceId: WORKSPACE, executionId: 'exec_1', blockId: 'block_1', invocationId: '3' }
const BASE = 'https://api.supermemory.ai/ns'

const addDocument = supermemoryAddDocumentTool as ToolConfig
const deleteDocuments = supermemoryDeleteDocumentsTool as ToolConfig
const deleteNamespace = supermemoryDeleteNamespaceTool as ToolConfig
const findMemoriesToForget = supermemoryFindMemoriesToForgetTool as ToolConfig
const forgetMemories = supermemoryForgetMemoriesTool as ToolConfig
const getDocument = supermemoryGetDocumentTool as ToolConfig
const getProfile = supermemoryGetProfileTool as ToolConfig
const search = supermemorySearchTool as ToolConfig
const setProfileBuckets = supermemorySetProfileBucketsTool as ToolConfig

function withRun(params: Record<string, unknown>) {
  return { accessToken: 'sm_test', person: 'user_42', _context: RUN, ...params }
}

function url(tool: ToolConfig, params: Record<string, unknown>): string {
  const { url } = tool.request
  return typeof url === 'function' ? url(withRun(params)) : url
}

function body(tool: ToolConfig, params: Record<string, unknown>) {
  if (typeof tool.request.body !== 'function') throw new Error(`${tool.id} has no request body`)
  return tool.request.body(withRun(params)) as Record<string, unknown>
}

async function transform(tool: ToolConfig, response: Response, params: Record<string, unknown>) {
  if (!tool.transformResponse) throw new Error(`${tool.id} has no transformResponse`)
  return tool.transformResponse(response, withRun(params))
}

describe('supermemory namespaces', () => {
  it.each([
    ['an empty', ''],
    ['a blank', '   '],
    ['a null', null],
    ['an undefined', undefined],
    ['a stringified object', '[object Object]'],
    ['a reference this run could not fill', '<start.metadata.subject>'],
    ['an incomplete subject', { kind: 'sim_user' }],
  ])(
    'Each person scope with %s person fails before any request instead of sharing a namespace',
    (_name, person) => {
      expect(() => url(addDocument, { scope: 'person', person, content: 'note' })).toThrow(
        'Each person scope needs a person'
      )
    }
  )

  it('the same person gets a different namespace in each workspace', () => {
    const first = url(search, { person: 'user_42' })
    const second = url(search, { person: 'user_42', _context: { ...RUN, workspaceId: 'ws_other' } })
    expect(first).toMatch(new RegExp(`^${BASE}/sim_${WORKSPACE}_person_[0-9a-f]{32}/search$`))
    expect(second).toMatch(/\/ns\/sim_ws_other_person_[0-9a-f]{32}\/search$/)
    expect(first.split('_person_')[1]).not.toBe(second.split('_person_')[1])
  })

  it('an email subject puts no email in the name, and its object and JSON forms give one name', () => {
    const subject = { kind: 'authenticated_email', email: 'Ada@Example.com' }
    const fromObject = url(search, { person: subject })
    expect(fromObject).not.toMatch(/ada|example/i)
    expect(url(search, { person: JSON.stringify(subject) })).toBe(fromObject)
    expect(url(search, { person: { ...subject, email: 'ada@example.com' } })).toBe(fromObject)
  })

  it('a leftover ns or person never overrides the chosen scope', () => {
    expect(url(search, { scope: 'workspace', ns: 'team_a', person: 'user_42' })).toBe(
      `${BASE}/sim_${WORKSPACE}_workspace/search`
    )
    expect(url(search, { scope: 'exact', ns: 'team_a', person: 'user_42' })).toBe(
      `${BASE}/team_a/search`
    )
    expect(url(search, { scope: 'person', ns: 'team_a' })).toBe(url(search, {}))
  })

  it.each([
    '../namespaces',
    'team/../../namespaces',
    'team%2Fother',
    'team a',
    '',
    'a'.repeat(101),
  ])('Exact namespace %j fails before it can reach another route', (ns) => {
    expect(() => url(search, { scope: 'exact', ns })).toThrow('Namespace must be')
  })

  it('Exact namespace keeps a hierarchical name with colons on its own route', () => {
    expect(url(getProfile, { scope: 'exact', ns: ' org:acme:user_1 ' })).toBe(
      `${BASE}/org:acme:user_1/profile`
    )
  })
})

describe('supermemory document ids', () => {
  it('in person and workspace scope one local id names a different document per namespace', () => {
    const shared = body(addDocument, { scope: 'workspace', documentId: 'conv_1', content: 'note' })
    const personal = body(addDocument, { documentId: 'conv_1', content: 'note' })
    expect(shared.id).toBe(`sim_${WORKSPACE}_workspace.conv_1`)
    expect(personal.id).toMatch(/^sim_.+_person_[0-9a-f]{32}\.conv_1$/)
    expect(url(getDocument, { scope: 'workspace', documentId: shared.id })).toBe(
      `${BASE}/sim_${WORKSPACE}_workspace/document/sim_${WORKSPACE}_workspace.conv_1`
    )
  })

  it('Exact namespace sends the id as typed, so documents written outside Sim stay reachable', () => {
    expect(
      body(addDocument, { scope: 'exact', ns: 'team_a', documentId: 'doc_9', content: 'x' }).id
    ).toBe('doc_9')
    expect(
      body(deleteDocuments, { scope: 'exact', ns: 'team_a', documentIds: 'doc_9, doc_10' })
    ).toEqual({ ids: ['doc_9', 'doc_10'] })
  })

  it('an id over 255 characters with the namespace in front fails before the request', () => {
    expect(() => body(addDocument, { documentId: 'a'.repeat(200), content: 'note' })).toThrow('255')
  })

  it('Add document returns the id it sent, so Get document reads it whatever id comes back', async () => {
    const sent = body(addDocument, { documentId: 'conv_1', content: 'note' }).id
    const result = await transform(
      addDocument,
      jsonResponse({ id: 'doc_assigned', status: 'queued' }),
      { documentId: 'conv_1', content: 'note' }
    )
    expect(result.output.id).toBe(sent)
    expect(url(getDocument, { documentId: result.output.id })).toMatch(
      new RegExp(`/document/${sent}$`)
    )
  })

  it('a blank Document ID derives the same id on a retry and a new one per loop iteration', () => {
    const first = body(addDocument, { documentId: '', content: 'note' }).id
    const retry = body(addDocument, { documentId: '  ', content: 'note' }).id
    const nextIteration = body(addDocument, {
      content: 'note',
      _context: { ...RUN, invocationId: '4' },
    }).id
    expect(first).toEqual(expect.any(String))
    expect(retry).toBe(first)
    expect(nextIteration).not.toBe(first)
  })
})

describe('supermemory request bodies', () => {
  it('search always sends mode, limit and threshold, and keeps an explicit 0', () => {
    expect(body(search, { query: 'delivery' })).toEqual({
      query: 'delivery',
      searchMode: 'hybrid',
      limit: 10,
      threshold: 0.3,
    })
    expect(body(search, { query: 'delivery', threshold: 0, limit: null })).toMatchObject({
      threshold: 0,
      limit: 10,
    })
  })

  it('a blank Buckets field leaves buckets out, since an empty list returns no bucket section', () => {
    expect(body(getProfile, { buckets: ' ' })).toEqual({})
    expect(body(getProfile, { buckets: 'work, travel,' })).toEqual({ buckets: ['work', 'travel'] })
  })

  it('the Markdown format asks for markdown and returns its text, not empty sections', async () => {
    expect(getProfile.request.headers(withRun({ format: 'markdown' })).Accept).toBe('text/markdown')
    const result = await transform(
      getProfile,
      new Response('## Static\n- Lives in Toronto', {
        headers: { 'Content-Type': 'text/markdown' },
      }),
      { format: 'markdown' }
    )
    expect(result.output.markdown).toBe('## Static\n- Lives in Toronto')
    expect(result.output.static).toBeUndefined()
  })

  it.each([
    ['metadata', addDocument, { content: 'note', metadata: '{"source": "slack"}' }, 'metadata'],
    [
      'a filter',
      search,
      { query: 'q', filter: { field: 'source', operator: 'eq', value: 'slack' } },
      'filter',
    ],
    [
      'bucket definitions',
      setProfileBuckets,
      { bucketDefinitions: '{"work": "Projects"}' },
      'buckets',
    ],
  ])(
    '%s from the JSON field or an agent goes out as an object, never as JSON text',
    (_name, tool, params, key) => {
      expect(body(tool, params)[key]).toEqual(expect.any(Object))
    }
  )

  it.each([
    [
      'metadata that is an array',
      addDocument,
      { content: 'note', metadata: '["slack"]' },
      'Metadata must be a JSON object',
    ],
    [
      'a filter that is invalid JSON',
      search,
      { query: 'q', filter: '{field: source}' },
      'Filter must be a JSON object',
    ],
    [
      'a bucket description that is not text',
      setProfileBuckets,
      { bucketDefinitions: '{"work": 3}' },
      'Bucket "work" needs a text description',
    ],
    [
      'no bucket definitions',
      setProfileBuckets,
      { bucketDefinitions: '{}' },
      'Bucket definitions need at least one bucket',
    ],
  ])('%s fails before the request', (_name, tool, params, message) => {
    expect(() => body(tool, params)).toThrow(message)
  })
})

describe('supermemory deletes', () => {
  it.each([
    ['Delete documents', deleteDocuments, { documentIds: 'conv_1, conv_2' }, 'conv_2'],
    ['Forget memories', forgetMemories, { memoryIds: 'mem_1, mem_2' }, 'mem_2'],
  ])(
    '%s fails on HTTP 200 when items failed, naming each id and reason',
    async (_name, tool, params, failedId) => {
      const response = jsonResponse({
        count: 1,
        errors: [{ id: failedId, error: 'Still processing' }],
        matches: [],
      })
      await expect(transform(tool, response, params)).rejects.toThrow(
        `${failedId}: Still processing`
      )
    }
  )

  it('Delete namespace sends no moveTo, and fails unless the namespace was deleted', async () => {
    expect(url(deleteNamespace, { scope: 'exact', ns: 'team_a' })).toBe(`${BASE}/team_a`)
    const queued = jsonResponse({
      status: 'queued',
      operationId: 'op_1',
      namespace: 'team_a',
      moveTo: 'team_b',
    })
    await expect(
      transform(deleteNamespace, queued, { scope: 'exact', ns: 'team_a' })
    ).rejects.toThrow('answered "queued"')
  })

  it('Forget memories takes the matches from Find memories to forget as they are', () => {
    const matches = [
      { id: 'mem_1', memory: 'Lives at 4 Elm Street' },
      { id: 'mem_2', memory: 'Moved from Elm Street' },
    ]
    expect(body(forgetMemories, { memoryIds: matches })).toEqual({ ids: ['mem_1', 'mem_2'] })
    expect(body(forgetMemories, { memoryIds: JSON.stringify(matches) })).toEqual({
      ids: ['mem_1', 'mem_2'],
    })
  })

  it('Find memories to forget always previews with dryRun true, whatever the params say', () => {
    expect(body(findMemoriesToForget, { query: 'old address', dryRun: false })).toEqual({
      query: 'old address',
      dryRun: true,
    })
  })
})

describe('supermemory-errors', () => {
  it('keeps the details supermemory sends with an error', () => {
    expect(
      extractErrorMessage(
        { status: 403, data: { error: 'Forbidden', details: 'Key cannot access namespace' } },
        ErrorExtractorId.SUPERMEMORY_ERRORS
      )
    ).toBe('Forbidden: Key cannot access namespace')
  })

  it('names each invalid field and never repeats the echoed input', () => {
    const data = {
      success: false,
      error: [
        { message: 'Expected number, received string', path: ['limit'] },
        { message: 'Invalid metadata value', path: ['metadata', 'owner'] },
      ],
      data: { query: 'private customer note' },
    }

    const message = extractErrorMessage({ status: 400, data }, ErrorExtractorId.SUPERMEMORY_ERRORS)
    expect(message).toBe(
      'Invalid request: limit: Expected number, received string; metadata.owner: Invalid metadata value'
    )
    expect(message).not.toContain('private customer note')
  })

  it('a 429 names the wait, so a rate limit does not read as an outage', () => {
    expect(
      extractErrorMessage(
        { status: 429, data: { code: 'RATE_LIMITED', retryAfterSeconds: 12 } },
        ErrorExtractorId.SUPERMEMORY_ERRORS
      )
    ).toBe('Rate limit reached for this supermemory API key. Try again in 12 seconds.')
  })
})
