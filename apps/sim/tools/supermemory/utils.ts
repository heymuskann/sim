import { sha256Hex } from '@sim/security/hash'
import { toBooleanOrNull, toNumberOrNull, toStringOrNull } from '@sim/utils/coerce'
import { isRecordLike, toArray, toRecord } from '@sim/utils/object'
import { UserFailure } from '@/lib/core/errors/user-failure'
import { deriveDeliveryKey } from '@/lib/core/http/derive-key'
import type {
  SupermemoryDocument,
  SupermemoryProfileMemory,
  SupermemoryScopeParams,
  SupermemorySearchResult,
} from '@/tools/supermemory/types'
import type { ToolConfig } from '@/tools/types'
import { safeUrlPathSegment } from '@/tools/url-path'

/**
 * Base URL for the supermemory API. Routes carry no version prefix.
 * @see https://supermemory.ai/docs/authentication
 */
export const SUPERMEMORY_API_BASE = 'https://api.supermemory.ai'

/** The documented namespace rule: letters, numbers, `-`, `_` and `:`, up to 100 characters. */
const NAMESPACE_PATTERN = /^[a-zA-Z0-9_:-]{1,100}$/

/** The documented maximum length of a caller-defined document id. */
const DOCUMENT_ID_MAX_LENGTH = 255

/** Versions the person hash, so a future change of input can never collide with today's names. */
const PERSON_HASH_LABEL = 'sim-supermemory/person/v1'

const MISSING_PERSON =
  'Each person scope needs a person. Turn on "Add run metadata" on the Start block and use <start.metadata.subject>, or pass an ID your own system verified.'

/** Values a reference to a missing field resolves to once it is turned into text. */
const UNRESOLVED_PERSON_TEXT = new Set(['[object Object]', 'null', 'undefined'])

/**
 * Sim's reference syntax. A reference Sim can't fill, such as one to a block the workflow doesn't
 * have, reaches the tool as its literal text, which would give every person the same namespace.
 */
const UNRESOLVED_REFERENCE = /<[^<>]+>/

const UNRESOLVED_PERSON_REFERENCE =
  'Each person scope needs a person, and Person is still a reference this run could not fill, such as one to a block the workflow does not have. Fix the reference, or pass an ID your own system verified.'

/** A metadata filter in the documented shape, for help text and parse errors. */
export const SUPERMEMORY_FILTER_EXAMPLE =
  '{"field": "source", "operator": "eq", "value": "slack"}, or {"operator": "and", "operands": [...]} to combine conditions'

/** Document metadata in the documented shape: flat keys with strings, numbers or booleans. */
export const SUPERMEMORY_METADATA_EXAMPLE = '{"source": "slack", "channel": "support"}'

export const supermemoryOAuth = {
  required: true,
  provider: 'supermemory',
  credentialKind: 'service-account',
} as const

/**
 * Params every tool shares: the saved key, and the scope that decides the namespace. The scope
 * fields are `user-only`, so a model calling the tool can never choose whose memory it reads.
 */
export const supermemoryScopeParams = {
  accessToken: {
    type: 'string',
    required: true,
    visibility: 'hidden',
    description: 'supermemory API key resolved from the selected credential',
  },
  scope: {
    type: 'string',
    required: false,
    visibility: 'user-only',
    description:
      'Whose memory to use: person (the default) gives each person their own namespace, workspace shares one namespace across this Sim workspace, and exact uses the namespace given in ns',
  },
  person: {
    type: 'string',
    required: false,
    visibility: 'user-only',
    description:
      'Who the memory belongs to, in person scope: <start.metadata.subject>, or an ID your own system verified. Never a value the person can type.',
  },
  ns: {
    type: 'string',
    required: false,
    visibility: 'user-only',
    description:
      'The namespace to use in exact scope, such as support_team: letters, numbers, hyphens, underscores and colons, up to 100 characters',
  },
} as const satisfies ToolConfig['params']

function checkedNamespace(value: unknown): string {
  const namespace = typeof value === 'string' ? value.trim() : ''
  if (!NAMESPACE_PATTERN.test(namespace)) {
    throw new UserFailure(
      'Namespace must be 1 to 100 letters, numbers, hyphens, underscores or colons, such as support_team'
    )
  }
  return namespace
}

function nonEmptyText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

/**
 * The stable key for a person: a run subject keyed by its kind (a Sim user by id, so a changed
 * email keeps their memory), or a builder's own id. Anything else fails rather than falling back to
 * a namespace other people share.
 */
function personKey(person: unknown): string {
  let subject = person
  if (typeof person === 'string') {
    const text = person.trim()
    if (!text || UNRESOLVED_PERSON_TEXT.has(text)) throw new UserFailure(MISSING_PERSON)
    if (UNRESOLVED_REFERENCE.test(text)) throw new UserFailure(UNRESOLVED_PERSON_REFERENCE)
    if (!text.startsWith('{')) return `id:${text}`
    try {
      subject = JSON.parse(text)
    } catch {
      throw new UserFailure(MISSING_PERSON)
    }
  }
  if (typeof subject === 'number' && Number.isFinite(subject)) return `id:${subject}`
  if (isRecordLike(subject)) {
    const userId = nonEmptyText(subject.userId)
    const email = nonEmptyText(subject.email)
    const provider = nonEmptyText(subject.provider)
    const tenantId = nonEmptyText(subject.tenantId)
    const subjectId = nonEmptyText(subject.subjectId)
    if (subject.kind === 'sim_user' && userId) return `sim_user:${userId}`
    if (subject.kind === 'authenticated_email' && email) return `email:${email.toLowerCase()}`
    if (subject.kind === 'external_user' && provider && tenantId && subjectId) {
      return `external:${provider}:${tenantId}:${subjectId}`
    }
  }
  throw new UserFailure(MISSING_PERSON)
}

/**
 * The namespace a call uses. Person and workspace names start with the run's workspace id, so a
 * key saved in two workspaces never mixes their people, and a person is a hash, so no email or id
 * appears in a name. Exact scope takes the name as given, checked against the documented rule.
 */
export function resolveSupermemoryNamespace(params: SupermemoryScopeParams): string {
  const scope = params.scope || 'person'
  if (scope === 'exact') return checkedNamespace(params.ns)
  if (scope !== 'person' && scope !== 'workspace') {
    throw new UserFailure('Scope must be person, workspace or exact')
  }
  const workspaceId = params._context?.workspaceId
  if (!workspaceId) {
    throw new UserFailure('This run has no workspace, so supermemory has no namespace to use')
  }
  if (scope === 'workspace') return checkedNamespace(`sim_${workspaceId}_workspace`)
  const hash = sha256Hex(JSON.stringify([PERSON_HASH_LABEL, workspaceId, personKey(params.person)]))
  return checkedNamespace(`sim_${workspaceId}_person_${hash.slice(0, 32)}`)
}

/** The namespace a finished call used, for its output: the request was built from the same params. */
export function supermemoryCallNamespace(params: SupermemoryScopeParams | undefined): string {
  return params ? resolveSupermemoryNamespace(params) : ''
}

/**
 * The URL of a route inside a namespace. Colons separate the levels of a hierarchical name
 * (`org:acme:user_1`) and are legal in a path, so they go out as written rather than as `%3A`.
 */
export function supermemoryUrl(namespace: string, route?: string): string {
  const segment = safeUrlPathSegment(namespace, 'namespace').replace(/%3A/gi, ':')
  return `${SUPERMEMORY_API_BASE}/ns/${segment}${route ? `/${route}` : ''}`
}

/** The URL of one document, its id encoded as a single path segment. */
export function supermemoryDocumentUrl(namespace: string, documentId: string): string {
  return supermemoryUrl(namespace, `document/${safeUrlPathSegment(documentId, 'documentId')}`)
}

/** The auth headers every request sends; the saved-credential check sends them too. */
export function supermemoryAuthHeaders(
  accessToken: string,
  accept = 'application/json'
): Record<string, string> {
  return { Authorization: `Bearer ${accessToken}`, Accept: accept }
}

/** Request headers. An Agent tool with no credential selected reaches here with no key. */
export function supermemoryHeaders(
  accessToken: string | undefined,
  accept = 'application/json'
): Record<string, string> {
  if (!accessToken) {
    throw new UserFailure('Select a supermemory credential to run this tool')
  }
  return { ...supermemoryAuthHeaders(accessToken, accept), 'Content-Type': 'application/json' }
}

/**
 * The document id to send. In person and workspace scope the namespace goes in front, so one local
 * id names a different document in each namespace; an id that already carries it (as Add document
 * returns it) goes as it is. Exact scope sends ids as typed, so documents written outside Sim stay
 * reachable. A blank id on Add derives one from the run, the same on a retry and new per loop
 * iteration; with no run identity, supermemory assigns one.
 */
export function supermemoryDocumentId(
  params: SupermemoryScopeParams,
  namespace: string,
  value: unknown,
  deriveForToolId?: string
): string | undefined {
  let localId = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''
  if (!localId && deriveForToolId) {
    const run = params._context
    if (!run?.executionId || !run.blockId || !run.invocationId) return undefined
    localId = deriveDeliveryKey(
      {
        executionId: run.executionId,
        blockId: run.blockId,
        invocationId: run.invocationId,
        toolId: deriveForToolId,
      },
      deriveForToolId
    )
  }
  if (!localId) return undefined
  const prefix = `${namespace}.`
  const id =
    (params.scope || 'person') === 'exact' || localId.startsWith(prefix)
      ? localId
      : `${prefix}${localId}`
  if (id.length > DOCUMENT_ID_MAX_LENGTH) {
    throw new UserFailure(
      `Document ID is ${id.length} characters with the namespace in front; supermemory allows ${DOCUMENT_ID_MAX_LENGTH}`
    )
  }
  return id
}

/** A required document id, for the tools that address one document. */
export function requiredSupermemoryDocumentId(
  params: SupermemoryScopeParams,
  namespace: string,
  value: unknown
): string {
  const id = supermemoryDocumentId(params, namespace, value)
  if (!id) throw new UserFailure('Document ID is required')
  return id
}

/**
 * Reads a JSON object from the block's code field (text) or an agent (an object), so it goes out
 * as an object: supermemory rejects JSON sent as a string.
 */
export function parseSupermemoryObject(
  value: unknown,
  label: string,
  example: string
): Record<string, unknown> | undefined {
  if (value === undefined || value === null) return undefined
  let parsed = value
  if (typeof value === 'string') {
    const text = value.trim()
    if (!text) return undefined
    try {
      parsed = JSON.parse(text)
    } catch {
      throw new UserFailure(`${label} must be a JSON object, such as ${example}`)
    }
  }
  if (!isRecordLike(parsed)) {
    throw new UserFailure(`${label} must be a JSON object, such as ${example}`)
  }
  return parsed
}

/**
 * Reads a list of ids or names: an array from an agent, or text from the block, either a JSON array
 * or values separated by commas or new lines. An entry with an `id` counts as that id, so the
 * matches from Find memories to forget or the documents from List documents can be passed as they
 * are. Blanks and repeats are dropped.
 */
export function parseSupermemoryList(value: unknown): string[] {
  let items: unknown[] = toArray(value)
  if (typeof value === 'string') {
    const text = value.trim()
    if (text.startsWith('[')) {
      try {
        items = toArray(JSON.parse(text))
      } catch {
        items = [text]
      }
    } else {
      items = text.split(/[\n,]/)
    }
  }
  const values = items.flatMap((item) => {
    const value = isRecordLike(item) ? item.id : item
    return typeof value === 'string' || typeof value === 'number' ? [String(value).trim()] : []
  })
  return [...new Set(values.filter(Boolean))]
}

/** A required list of 1 to `max` ids, for the tools that delete or forget by id. */
export function requiredSupermemoryIds(value: unknown, label: string, max: number): string[] {
  const ids = parseSupermemoryList(value)
  if (ids.length === 0) throw new UserFailure(`${label}: give at least one ID`)
  if (ids.length > max) throw new UserFailure(`${label}: at most ${max} at a time`)
  return ids
}

/**
 * Fails a delete or forget that reported per-item errors: supermemory answers HTTP 200 even when
 * some items failed, so the block would otherwise report success.
 */
export function throwOnSupermemoryItemErrors(data: Record<string, unknown>, action: string): void {
  const failures = toArray(data.errors).flatMap((entry) => {
    const item = toRecord(entry)
    const id = toStringOrNull(item.id)
    return id ? [`${id}: ${toStringOrNull(item.error) ?? 'failed'}`] : []
  })
  if (failures.length > 0) {
    const done = toNumberOrNull(data.count) ?? 0
    throw new Error(
      `${action} failed for ${failures.length} item${failures.length === 1 ? '' : 's'} (${done} succeeded): ${failures.join('; ')}`
    )
  }
}

/** Maps one documented search result; `memory` and `chunk` are each absent for the other kind. */
export function mapSupermemorySearchResult(value: unknown): SupermemorySearchResult {
  const result = toRecord(value)
  const system = toRecord(result.system)
  return {
    id: toStringOrNull(result.id) ?? '',
    memory: toStringOrNull(result.memory),
    chunk: toStringOrNull(result.chunk),
    similarity: toNumberOrNull(result.similarity) ?? 0,
    metadata: toRecord(result.metadata),
    isLatest: toBooleanOrNull(result.isLatest) ?? false,
    isInference: toBooleanOrNull(result.isInference) ?? false,
    system: {
      createdAt: toStringOrNull(system.createdAt),
      updatedAt: toStringOrNull(system.updatedAt) ?? '',
    },
  }
}

/** Maps a documented list of `{ id, memory }` entries: a profile section or a forget preview. */
export function mapSupermemoryMemories(value: unknown): SupermemoryProfileMemory[] {
  return toArray(value).map((entry) => {
    const memory = toRecord(entry)
    return { id: toStringOrNull(memory.id) ?? '', memory: toStringOrNull(memory.memory) ?? '' }
  })
}

/** Maps a documented document, lifting its `system` fields to the top level. */
export function mapSupermemoryDocument(value: unknown): SupermemoryDocument {
  const document = toRecord(value)
  const system = toRecord(document.system)
  return {
    id: toStringOrNull(document.id) ?? '',
    title: toStringOrNull(document.title),
    type: toStringOrNull(document.type) ?? '',
    summary: toStringOrNull(document.summary),
    metadata: toRecord(document.metadata),
    status: toStringOrNull(system.status) ?? 'unknown',
    dreamingStatus: toStringOrNull(system.dreamingStatus) ?? '',
    createdAt: toStringOrNull(system.createdAt) ?? '',
    updatedAt: toStringOrNull(system.updatedAt) ?? '',
  }
}
