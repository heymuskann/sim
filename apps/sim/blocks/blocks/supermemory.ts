import { SupermemoryIcon } from '@/components/icons'
import { AuthMode, type BlockConfig, type BlockMeta, IntegrationType } from '@/blocks/types'
import { mapperOperation, parseOptionalNumberInput } from '@/blocks/utils'

export const SupermemoryBlock: BlockConfig = {
  type: 'supermemory',
  name: 'supermemory',
  description: 'Give agents memory of each person with supermemory',
  authMode: AuthMode.ApiKey,
  longDescription:
    "Give agents memory that lasts across conversations. By default each person gets their own namespace, built from the run's signed-in subject, so one person's memories never show up for another. Search memories and source passages, read a profile, save and update documents, organize profiles into buckets, and forget or delete data when someone asks.",
  docsLink: 'https://docs.sim.ai/integrations/supermemory',
  category: 'tools',
  integrationType: IntegrationType.AI,
  bgColor: '#0562EF',
  icon: SupermemoryIcon,
  canvasPresentation: {
    defaultTitle: 'supermemory',
    sentences: {
      byOperation: {
        supermemory_search: [
          'Search memories',
          { text: 'of', field: ['person', 'ns'] },
          { text: 'for', field: 'query', core: true },
        ],
        supermemory_get_profile: ['Read profile', { text: 'of', field: ['person', 'ns'] }],
        supermemory_get_document: [
          { text: 'Read document', field: 'documentId', core: true },
          { text: 'of', field: ['person', 'ns'] },
        ],
        supermemory_list_documents: ['List documents', { text: 'of', field: ['person', 'ns'] }],
        supermemory_find_memories_to_forget: [
          'Find memories',
          { text: 'of', field: ['person', 'ns'] },
          { text: 'to forget about', field: 'query', core: true },
        ],
        supermemory_add_document: [
          { text: 'Remember', field: 'content', core: true },
          { text: 'as document', field: 'documentId' },
          { text: 'for', field: ['person', 'ns'] },
        ],
        supermemory_update_document: [
          { text: 'Update document', field: 'documentId', core: true },
          { text: 'of', field: ['person', 'ns'] },
          { text: 'with', field: 'content' },
        ],
        supermemory_set_profile_buckets: [
          'Set profile buckets',
          { text: 'for', field: ['person', 'ns'] },
        ],
        supermemory_forget_memories: [
          { text: 'Forget', field: 'memoryIds', core: true },
          { text: 'of', field: ['person', 'ns'] },
        ],
        supermemory_delete_documents: [
          { text: 'Delete', field: 'documentIds', core: true },
          { text: 'of', field: ['person', 'ns'] },
        ],
        supermemory_delete_namespace: ['Delete namespace', { text: 'of', field: ['person', 'ns'] }],
      },
    },
  },
  subBlocks: [
    {
      id: 'operation',
      title: 'Operation',
      type: 'dropdown',
      options: [
        { label: 'Search Memories', id: 'supermemory_search' },
        { label: 'Get Profile', id: 'supermemory_get_profile' },
        { label: 'Get Document', id: 'supermemory_get_document' },
        { label: 'List Documents', id: 'supermemory_list_documents' },
        { label: 'Find Memories to Forget', id: 'supermemory_find_memories_to_forget' },
        { label: 'Add Document', id: 'supermemory_add_document' },
        { label: 'Update Document', id: 'supermemory_update_document' },
        { label: 'Set Profile Buckets', id: 'supermemory_set_profile_buckets' },
        { label: 'Forget Memories', id: 'supermemory_forget_memories' },
        { label: 'Delete Documents', id: 'supermemory_delete_documents' },
        { label: 'Delete Namespace', id: 'supermemory_delete_namespace' },
      ],
      value: () => 'supermemory_search',
    },
    {
      id: 'credential',
      title: 'supermemory Account',
      type: 'oauth-input',
      serviceId: 'supermemory',
      credentialKind: 'service-account',
      canonicalParamId: 'oauthCredential',
      mode: 'basic',
      placeholder: 'Select supermemory credential',
      required: true,
    },
    {
      id: 'manualCredential',
      title: 'supermemory Account',
      type: 'short-input',
      canonicalParamId: 'oauthCredential',
      mode: 'advanced',
      placeholder: 'Enter credential ID',
      required: true,
    },
    {
      id: 'scope',
      title: 'Scope',
      type: 'dropdown',
      options: [
        { label: 'Each person', id: 'person' },
        { label: 'Whole workspace', id: 'workspace' },
        { label: 'Exact namespace', id: 'exact' },
      ],
      value: () => 'person',
      tooltip:
        "Each person gives every person their own namespace, so one person's memories never show up for another. Whole workspace shares one namespace across this workspace. Exact namespace uses the name you give.",
    },
    {
      id: 'person',
      title: 'Person',
      type: 'short-input',
      condition: { field: 'scope', value: 'person' },
      required: { field: 'scope', value: 'person' },
      placeholder: '<start.metadata.subject>',
      tooltip:
        'Who the memory belongs to. Turn on Add run metadata on the Start block and use <start.metadata.subject>, or an ID your own system verified. Never a value the person can type. A run started with a personal API key has the key owner as its subject.',
    },
    {
      id: 'ns',
      title: 'Namespace',
      type: 'short-input',
      condition: { field: 'scope', value: 'exact' },
      required: { field: 'scope', value: 'exact' },
      placeholder: 'support_team',
      tooltip: 'Letters, numbers, hyphens, underscores and colons, up to 100 characters.',
    },
    {
      id: 'query',
      title: 'Query',
      type: 'short-input',
      condition: {
        field: 'operation',
        value: ['supermemory_search', 'supermemory_find_memories_to_forget'],
      },
      placeholder: 'A question or topic, such as delivery preferences',
      required: true,
    },
    {
      id: 'content',
      title: 'Content',
      type: 'long-input',
      condition: {
        field: 'operation',
        value: ['supermemory_add_document', 'supermemory_update_document'],
      },
      required: { field: 'operation', value: 'supermemory_add_document' },
      placeholder: 'Text, a conversation, or a URL to remember',
    },
    {
      id: 'documentId',
      title: 'Document ID',
      type: 'short-input',
      condition: {
        field: 'operation',
        value: [
          'supermemory_add_document',
          'supermemory_update_document',
          'supermemory_get_document',
        ],
      },
      required: {
        field: 'operation',
        value: ['supermemory_update_document', 'supermemory_get_document'],
      },
      placeholder: 'conv_123',
    },
    {
      id: 'documentIds',
      title: 'Document IDs',
      type: 'short-input',
      canvasNoun: 'documents',
      condition: { field: 'operation', value: 'supermemory_delete_documents' },
      placeholder: 'conv_123, conv_456',
      required: true,
    },
    {
      id: 'memoryIds',
      title: 'Memory IDs',
      type: 'short-input',
      canvasNoun: 'memories',
      condition: { field: 'operation', value: 'supermemory_forget_memories' },
      placeholder: 'IDs separated by commas, or the matches from Find Memories to Forget',
      required: true,
    },
    {
      id: 'bucketDefinitions',
      title: 'Bucket Definitions',
      type: 'code',
      language: 'json',
      condition: { field: 'operation', value: 'supermemory_set_profile_buckets' },
      placeholder: '{"travel": "Trips, destinations and travel preferences"}',
      required: true,
      wandConfig: {
        enabled: true,
        prompt:
          'Generate a JSON object that maps profile bucket names to descriptions of what belongs in each. Names use lowercase letters, numbers, hyphens and underscores, start with a letter or number, run up to 64 characters, and cannot be static or dynamic. Return ONLY the JSON object.',
        placeholder: 'Describe the topics the profile should sort memories into...',
        generationType: 'json-object',
      },
    },
    {
      id: 'format',
      title: 'Format',
      type: 'dropdown',
      condition: { field: 'operation', value: 'supermemory_get_profile' },
      options: [
        { label: 'JSON', id: 'json' },
        { label: 'Markdown', id: 'markdown' },
      ],
      value: () => 'json',
      mode: 'advanced',
    },
    {
      id: 'buckets',
      title: 'Buckets',
      type: 'short-input',
      condition: { field: 'operation', value: 'supermemory_get_profile' },
      placeholder: 'preferences, travel (blank for every bucket)',
      mode: 'advanced',
    },
    {
      id: 'searchMode',
      title: 'Search Mode',
      type: 'dropdown',
      condition: { field: 'operation', value: 'supermemory_search' },
      options: [
        { label: 'Memories and passages', id: 'hybrid' },
        { label: 'Memories only', id: 'memories' },
        { label: 'Passages only', id: 'chunks' },
      ],
      value: () => 'hybrid',
      mode: 'advanced',
    },
    {
      id: 'limit',
      title: 'Max Results',
      type: 'short-input',
      condition: {
        field: 'operation',
        value: ['supermemory_search', 'supermemory_list_documents'],
      },
      placeholder: '1 to 100 (defaults to 10)',
      mode: 'advanced',
    },
    {
      id: 'threshold',
      title: 'Minimum Relevance',
      type: 'short-input',
      condition: { field: 'operation', value: 'supermemory_search' },
      placeholder: '0 to 1 (defaults to 0.3)',
      mode: 'advanced',
    },
    {
      id: 'filter',
      title: 'Metadata Filter',
      type: 'code',
      language: 'json',
      condition: {
        field: 'operation',
        value: ['supermemory_search', 'supermemory_get_profile', 'supermemory_list_documents'],
      },
      placeholder: '{"field": "source", "operator": "eq", "value": "slack"}',
      mode: 'advanced',
      wandConfig: {
        enabled: true,
        prompt:
          'Generate a supermemory metadata filter as JSON. One condition is {"field": "<metadata key>", "operator": "eq", "value": "<value>"}; operators are eq and neq for text, numbers or booleans; gt, gte, lt and lte for numbers; contains and notContains for text; and arrayContains and arrayNotContains for lists of text. Combine conditions with {"operator": "and", "operands": [...]} or {"operator": "or", "operands": [...]}. Return ONLY the JSON object.',
        placeholder: 'Describe which memories to match...',
        generationType: 'json-object',
      },
    },
    {
      id: 'taskType',
      title: 'Pipeline',
      type: 'dropdown',
      condition: { field: 'operation', value: 'supermemory_add_document' },
      options: [
        { label: 'Memory', id: 'memory' },
        { label: 'Reference', id: 'superrag' },
      ],
      value: () => 'memory',
      mode: 'advanced',
      tooltip:
        'Memory learns facts and updates the profile. Reference only makes the content searchable as passages, with no memories.',
    },
    {
      id: 'dreaming',
      title: 'Processing Mode',
      type: 'dropdown',
      condition: {
        field: 'operation',
        value: ['supermemory_add_document', 'supermemory_update_document'],
      },
      options: [
        { label: 'Dynamic', id: 'dynamic' },
        { label: 'Instant', id: 'instant' },
      ],
      value: () => 'dynamic',
      mode: 'advanced',
      tooltip:
        'Dynamic groups related documents before forming memories. Use Instant only when a later step in the same run reads the new memories or the profile.',
    },
    {
      id: 'date',
      title: 'Original Date',
      type: 'short-input',
      condition: { field: 'operation', value: 'supermemory_add_document' },
      placeholder: 'e.g. 2026-01-15',
      mode: 'advanced',
      wandConfig: {
        enabled: true,
        prompt:
          'Generate an ISO 8601 date or timestamp for when the content was originally created. Return ONLY the date string.',
        generationType: 'timestamp',
      },
    },
    {
      id: 'metadata',
      title: 'Metadata',
      type: 'code',
      language: 'json',
      condition: {
        field: 'operation',
        value: ['supermemory_add_document', 'supermemory_update_document'],
      },
      placeholder: '{"source": "slack", "channel": "support"}',
      mode: 'advanced',
      wandConfig: {
        enabled: true,
        prompt:
          'Generate a flat JSON object of document metadata. Values are strings, numbers, booleans or lists of strings. Return ONLY the JSON object.',
        placeholder: 'Describe the metadata to store...',
        generationType: 'json-object',
      },
    },
    {
      id: 'supportingContext',
      title: 'Extraction Guidance',
      type: 'long-input',
      condition: { field: 'operation', value: 'supermemory_add_document' },
      placeholder:
        'Support chats with customers of an online store. Focus on orders and delivery preferences.',
      mode: 'advanced',
      tooltip:
        'Guides how memories are extracted in this namespace, up to 1,500 characters. It stays saved on the namespace.',
    },
    {
      id: 'timeout',
      title: 'Timeout (ms)',
      type: 'short-input',
      condition: {
        field: 'operation',
        value: ['supermemory_search', 'supermemory_get_profile'],
      },
      placeholder: 'e.g. 3000 inside a live chat',
      mode: 'advanced',
    },
    {
      id: 'page',
      title: 'Page',
      type: 'short-input',
      condition: { field: 'operation', value: 'supermemory_list_documents' },
      placeholder: '1',
      mode: 'advanced',
    },
    {
      id: 'sort',
      title: 'Sort By',
      type: 'dropdown',
      condition: { field: 'operation', value: 'supermemory_list_documents' },
      options: [
        { label: 'Date added', id: 'createdAt' },
        { label: 'Date updated', id: 'updatedAt' },
      ],
      value: () => 'createdAt',
      mode: 'advanced',
    },
    {
      id: 'order',
      title: 'Order',
      type: 'dropdown',
      condition: { field: 'operation', value: 'supermemory_list_documents' },
      options: [
        { label: 'Newest first', id: 'desc' },
        { label: 'Oldest first', id: 'asc' },
      ],
      value: () => 'desc',
      mode: 'advanced',
    },
  ],
  tools: {
    access: [
      'supermemory_search',
      'supermemory_get_profile',
      'supermemory_get_document',
      'supermemory_list_documents',
      'supermemory_find_memories_to_forget',
      'supermemory_add_document',
      'supermemory_update_document',
      'supermemory_set_profile_buckets',
      'supermemory_forget_memories',
      'supermemory_delete_documents',
      'supermemory_delete_namespace',
    ],
    config: {
      tool: (params) => params.operation,
      params: (params, context) => {
        const operation = mapperOperation(params, context)
        const isSearch = operation === 'supermemory_search'
        const isList = operation === 'supermemory_list_documents'
        const isRecall = isSearch || operation === 'supermemory_get_profile'
        return {
          ...params,
          limit:
            isSearch || isList
              ? parseOptionalNumberInput(params.limit, 'Max Results', {
                  integer: true,
                  min: 1,
                  max: 100,
                })
              : undefined,
          threshold: isSearch
            ? parseOptionalNumberInput(params.threshold, 'Minimum Relevance', { min: 0, max: 1 })
            : undefined,
          timeout: isRecall
            ? parseOptionalNumberInput(params.timeout, 'Timeout (ms)', { integer: true, min: 1 })
            : undefined,
          page: isList
            ? parseOptionalNumberInput(params.page, 'Page', { integer: true, min: 1 })
            : undefined,
        }
      },
    },
  },
  inputs: {
    operation: { type: 'string', description: 'Operation to perform' },
    oauthCredential: { type: 'string', description: 'Saved supermemory API key credential ID' },
    scope: { type: 'string', description: 'Whose memory to use: person, workspace, or exact' },
    person: {
      type: 'string',
      description: 'Who the memory belongs to, in person scope: a run subject or a trusted ID',
    },
    ns: { type: 'string', description: 'Namespace to use in exact scope' },
    query: { type: 'string', description: 'Question, topic, or phrase to search or forget' },
    content: { type: 'string', description: 'Text, conversation, or URL to remember' },
    documentId: { type: 'string', description: 'Your own ID for the document' },
    documentIds: { type: 'string', description: 'Document IDs to delete, separated by commas' },
    memoryIds: { type: 'string', description: 'Memory IDs to forget, separated by commas' },
    bucketDefinitions: {
      type: 'json',
      description: 'Bucket names mapped to descriptions of what belongs in each',
    },
    format: { type: 'string', description: 'Profile format: json or markdown' },
    buckets: { type: 'string', description: 'Profile bucket names to include' },
    searchMode: { type: 'string', description: 'Search mode: hybrid, memories, or chunks' },
    limit: { type: 'number', description: 'Maximum number of results or documents per page' },
    threshold: { type: 'number', description: 'Minimum relevance score from 0 to 1' },
    filter: { type: 'json', description: 'Metadata filter' },
    taskType: { type: 'string', description: 'Pipeline: memory or superrag' },
    dreaming: { type: 'string', description: 'Processing mode: dynamic or instant' },
    date: { type: 'string', description: 'When the content is from, in ISO 8601 format' },
    metadata: { type: 'json', description: 'Key-value metadata stored on the document' },
    supportingContext: {
      type: 'string',
      description: 'Guidance for how memories are extracted in this namespace',
    },
    timeout: { type: 'number', description: 'Longest wait in milliseconds' },
    page: { type: 'number', description: 'Page of documents to return, starting at 1' },
    sort: { type: 'string', description: 'Sort documents by createdAt or updatedAt' },
    order: { type: 'string', description: 'Sort order: desc or asc' },
  },
  outputs: {
    namespace: { type: 'string', description: 'The namespace this call used' },
    id: {
      type: 'string',
      description: 'Document ID',
      condition: {
        field: 'operation',
        value: [
          'supermemory_add_document',
          'supermemory_update_document',
          'supermemory_get_document',
        ],
      },
    },
    status: {
      type: 'string',
      description:
        'Processing state (queued, extracting, chunking, embedding, indexing, done, failed, or unknown), or deleted after Delete Namespace',
      condition: {
        field: 'operation',
        value: [
          'supermemory_add_document',
          'supermemory_update_document',
          'supermemory_get_document',
          'supermemory_delete_namespace',
        ],
      },
    },
    title: {
      type: 'string',
      description: 'Extracted or given title',
      condition: { field: 'operation', value: 'supermemory_get_document' },
    },
    type: {
      type: 'string',
      description: 'Detected source or content type',
      condition: { field: 'operation', value: 'supermemory_get_document' },
    },
    summary: {
      type: 'string',
      description: 'Generated summary, when there is one',
      condition: { field: 'operation', value: 'supermemory_get_document' },
    },
    content: {
      type: 'string',
      description: 'Extracted text, or a temporary download link for an image',
      condition: { field: 'operation', value: 'supermemory_get_document' },
    },
    metadata: {
      type: 'json',
      description: 'Metadata stored on the document',
      condition: { field: 'operation', value: 'supermemory_get_document' },
    },
    dreamingStatus: {
      type: 'string',
      description: 'dreaming while memories are still forming from the document, then done',
      condition: { field: 'operation', value: 'supermemory_get_document' },
    },
    createdAt: {
      type: 'string',
      description: 'ISO 8601 time the document was added',
      condition: { field: 'operation', value: 'supermemory_get_document' },
    },
    updatedAt: {
      type: 'string',
      description: 'ISO 8601 time of the latest update',
      condition: { field: 'operation', value: 'supermemory_get_document' },
    },
    results: {
      type: 'array',
      description:
        'Matching results, most relevant first (id, memory, chunk, similarity, metadata, isLatest, isInference, system with createdAt and updatedAt)',
      condition: { field: 'operation', value: 'supermemory_search' },
    },
    searchTime: {
      type: 'number',
      description: 'Server-side search time in milliseconds',
      condition: { field: 'operation', value: 'supermemory_search' },
    },
    static: {
      type: 'array',
      description: 'Lasting facts about the subject (id, memory)',
      condition: {
        field: 'operation',
        value: 'supermemory_get_profile',
        and: { field: 'format', value: 'markdown', not: true },
      },
    },
    dynamic: {
      type: 'array',
      description: 'Recent or changing context (id, memory)',
      condition: {
        field: 'operation',
        value: 'supermemory_get_profile',
        and: { field: 'format', value: 'markdown', not: true },
      },
    },
    buckets: {
      type: 'json',
      description:
        'Topic sections keyed by bucket name, such as preferences, each a list of (id, memory)',
      condition: {
        field: 'operation',
        value: 'supermemory_get_profile',
        and: { field: 'format', value: 'markdown', not: true },
      },
    },
    markdown: {
      type: 'string',
      description: 'The whole profile as Markdown',
      condition: {
        field: 'operation',
        value: 'supermemory_get_profile',
        and: { field: 'format', value: 'markdown' },
      },
    },
    documents: {
      type: 'array',
      description:
        'Documents on this page (id, title, type, summary, url, metadata, status, dreamingStatus, memoryCount, createdAt, updatedAt)',
      condition: { field: 'operation', value: 'supermemory_list_documents' },
    },
    pagination: {
      type: 'json',
      description: 'Page position (currentPage, totalPages, totalItems, hasMore)',
      condition: { field: 'operation', value: 'supermemory_list_documents' },
    },
    count: {
      type: 'number',
      description: 'Number of memories that match, memories forgotten, or documents deleted',
      condition: {
        field: 'operation',
        value: [
          'supermemory_find_memories_to_forget',
          'supermemory_forget_memories',
          'supermemory_delete_documents',
        ],
      },
    },
    matches: {
      type: 'array',
      description: 'Memories that match, for review before forgetting them (id, memory)',
      condition: { field: 'operation', value: 'supermemory_find_memories_to_forget' },
    },
    deletedDocumentsCount: {
      type: 'number',
      description: 'Number of documents deleted with the namespace',
      condition: { field: 'operation', value: 'supermemory_delete_namespace' },
    },
    deletedMemoriesCount: {
      type: 'number',
      description: 'Number of memories deleted with the namespace',
      condition: { field: 'operation', value: 'supermemory_delete_namespace' },
    },
    definitions: {
      type: 'json',
      description:
        'Every bucket the namespace profile now uses, keyed by name with its description',
      condition: { field: 'operation', value: 'supermemory_set_profile_buckets' },
    },
  },
}

export const SupermemoryBlockMeta = {
  tags: ['agentic', 'llm', 'knowledge-base', 'vector-search'],
  url: 'https://supermemory.ai',
  templates: [
    {
      icon: SupermemoryIcon,
      title: 'supermemory chat that remembers people',
      prompt:
        'Build a chat workflow that remembers each person across conversations. Turn on Add run metadata on the Start block and use <start.metadata.subject> as the supermemory person, get their profile as Markdown and search their memories for the new message side by side with a 3000 ms timeout and the error paths wired, then have an agent answer with that context, treating inferred facts as guesses and older facts as possibly out of date. Save each turn with Add Document under the conversation ID.',
      modules: ['agent', 'workflows'],
      category: 'support',
      tags: ['personalization', 'support'],
      featured: true,
    },
    {
      icon: SupermemoryIcon,
      title: 'supermemory support agent per customer',
      prompt:
        "Build a workflow that runs when a Zendesk ticket arrives, uses the requester's Zendesk user ID as the supermemory person, reads their profile and searches their memories for the same problem, and has an agent draft a reply that treats inferred facts as guesses and older facts as possibly out of date. Save the ticket and the final reply with Add Document under the ticket ID, with the date the ticket was created.",
      modules: ['agent', 'workflows'],
      category: 'support',
      tags: ['support', 'personalization'],
      alsoIntegrations: ['zendesk'],
    },
    {
      icon: SupermemoryIcon,
      title: 'supermemory team knowledge base',
      prompt:
        'Create a workflow that saves our handbook and process docs to supermemory in Whole workspace scope with the Reference pipeline, and a chat workflow that searches the same scope for the 5 closest passages before an agent answers from them and says when it found nothing.',
      modules: ['agent', 'workflows'],
      category: 'productivity',
      tags: ['knowledge', 'team'],
    },
    {
      icon: SupermemoryIcon,
      title: 'supermemory forget on request',
      prompt:
        'Build a chat workflow that handles requests like "forget my old address": run Find Memories to Forget on the request with <start.metadata.subject> as the person, have an agent keep only the matches that are really about it, pass those to Forget Memories, and reply with what was forgotten.',
      modules: ['agent', 'workflows'],
      category: 'support',
      tags: ['privacy', 'compliance'],
    },
    {
      icon: SupermemoryIcon,
      title: 'supermemory delete my data',
      prompt:
        "Build a chat workflow that runs with a separate supermemory credential only admins can use, an org admin or owner key with write access, and deletes a signed-in person's data when they ask and confirm: run Delete Namespace with <start.metadata.subject> as the person, then reply with how many documents and memories were deleted, and that anything saved with Whole workspace scope stays.",
      modules: ['workflows'],
      category: 'operations',
      tags: ['privacy', 'compliance'],
    },
    {
      icon: SupermemoryIcon,
      title: 'supermemory synced Notion pages',
      prompt:
        'Build a workflow that runs when a Notion page is edited and replaces its saved copy in supermemory: Update Document in Whole workspace scope with the ID notion_ followed by the page ID, the ID the page was first added under, and the new page text, so search finds the current version.',
      modules: ['workflows'],
      category: 'productivity',
      tags: ['knowledge', 'sync'],
      alsoIntegrations: ['notion'],
    },
    {
      icon: SupermemoryIcon,
      title: 'supermemory Slack assistant per teammate',
      prompt:
        "Create a Slack bot workflow that answers teammates in a channel: use the message author's Slack user ID as the supermemory person, read their profile and search their memories before an agent replies in the thread, treating inferred facts as guesses and older facts as possibly out of date, and save each exchange with Add Document under the thread ID.",
      modules: ['agent', 'workflows'],
      category: 'productivity',
      tags: ['team', 'personalization'],
      alsoIntegrations: ['slack'],
    },
    {
      icon: SupermemoryIcon,
      title: 'supermemory history import',
      prompt:
        'Build a workflow that imports past customer conversations from a Sim table into supermemory: sort the rows oldest to newest, loop over them, and save each with Add Document under its conversation ID, with the customer ID as the person and the original date set on every document.',
      modules: ['tables', 'workflows'],
      category: 'operations',
      tags: ['migration', 'personalization'],
    },
  ],
  skills: [
    {
      name: 'remember-conversations-with-supermemory',
      description:
        'Save conversations, notes, and URLs to supermemory so the next conversation starts with them.',
      content:
        "# Remember Conversations with supermemory\n\nSave what people say so the next conversation starts with it.\n\n## Steps\n1. Keep Scope on Each person and set Person to <start.metadata.subject> with Add run metadata on, or to an ID your own system verified.\n2. Use Add Document with the conversation turn, notes, or a URL in Content.\n3. Set Document ID to the conversation or ticket ID and reuse it, so new messages add to the same document instead of making copies.\n4. Add Metadata such as the source or channel when you'll want to filter by it later.\n5. Keep the Dynamic processing mode. Choose Instant only when a later step in the same run reads the new memories or the profile.\n\n## Output\nThe namespace, the document ID, and its processing status, such as queued.\n\nReference: https://supermemory.ai/docs/ingestion/add-memories",
    },
    {
      name: 'recall-context-with-supermemory-search',
      description:
        "Search a person's supermemory for the memories and source passages that answer a question.",
      content:
        '# Recall Context with supermemory Search\n\nGive an agent what it needs to know before it answers.\n\n## Steps\n1. Use Search Memories with the same scope and person you save to.\n2. Write the query as a plain question or topic, such as "What does this customer prefer for delivery?"\n3. Keep Memories and passages to get learned facts and source text together; choose Memories only or Passages only to narrow it.\n4. Raise Minimum Relevance for fewer, closer matches, or lower it when too little comes back; set Max Results to keep the context short.\n5. Inside a live chat, set a short Timeout and wire the error path, so the agent still answers when search is slow.\n6. Pass each result\'s memory or chunk text to the agent, and treat inferred results as guesses.\n\n## Output\nResults ranked by relevance, each with its memory or passage text, similarity score, and metadata.\n\nReference: https://supermemory.ai/docs/recall/search',
    },
    {
      name: 'personalize-replies-with-a-supermemory-profile',
      description:
        "Read the profile supermemory keeps for a person and use it to personalize an agent's reply.",
      content:
        "# Personalize Replies with a supermemory Profile\n\nStart every reply with what's already known about the person.\n\n## Steps\n1. Use Get Profile in the person's scope; it needs no query.\n2. Choose the Markdown format to put the whole profile in the agent's instructions, or JSON to use the static facts, dynamic context, and buckets separately.\n3. Name buckets in Buckets to return only some topics, such as preferences.\n4. Pair the profile with Search Memories when the reply also needs details on one topic.\n5. Save the new conversation with Add Document so the profile stays current.\n\n## Output\nThe profile as Markdown, or its static facts, dynamic context, and topic buckets.\n\nReference: https://supermemory.ai/docs/recall/user-profiles",
    },
    {
      name: 'forget-on-request-with-supermemory',
      description:
        'Forget the memories a person asks you to forget, after previewing which ones match.',
      content:
        '# Forget on Request with supermemory\n\nRemove what a person asks you to forget, and nothing else.\n\n## Steps\n1. Use Find Memories to Forget with their request, such as "my old address", in their scope. It changes nothing and returns at most 100 matches; after forgetting them, run it again for more.\n2. Review the matches, or have an agent keep only the ones that are about the request.\n3. Pass the matches you keep to Forget Memories.\n4. If the facts came from a document that should go too, delete or update that document, since its passage can still be found in search.\n\n## Output\nThe matches to review, then the number of memories forgotten.\n\nReference: https://supermemory.ai/docs/v5/api-reference/content-management/forget-memories-semantically',
    },
    {
      name: 'keep-saved-documents-current-with-supermemory',
      description:
        'Replace a saved document in supermemory when its source changes, so search finds the current version.',
      content:
        "# Keep Saved Documents Current with supermemory\n\nReplace a saved copy when its source changes.\n\n## Steps\n1. Save each source with Add Document under a stable ID, such as notion_ followed by the page ID.\n2. When the source changes, use Update Document with the same ID and the new content; fields left blank stay as they are.\n3. Use List Documents to see what's saved, and Get Document to check one document's processing state.\n4. Use Delete Documents for sources that are gone. Only documents that finished processing can be deleted.\n\n## Output\nThe document ID and its processing status after each change.\n\nReference: https://supermemory.ai/docs/ingestion/document-operations",
    },
    {
      name: 'import-history-into-supermemory',
      description:
        'Backfill past conversations or records into supermemory with their original dates.',
      content:
        '# Import History into supermemory\n\nBackfill past conversations or records so memory starts complete.\n\n## Steps\n1. Sort the records oldest to newest.\n2. Loop over them and save each with Add Document, with its own Document ID and its original date in Original Date.\n3. Choose the Reference pipeline for material that only needs to be searchable, with no memories or profile updates.\n\n## Output\nOne document ID and processing status per record.\n\nReference: https://supermemory.ai/docs/ingestion/batch-ingest-historical-data',
    },
    {
      name: 'organize-profiles-with-supermemory-buckets',
      description:
        'Add topic buckets that sort the memories in a supermemory profile, each with a description.',
      content:
        '# Organize Profiles with supermemory Buckets\n\nGive a profile topic sections that fit your product.\n\n## Steps\n1. Use Set Profile Buckets with names mapped to descriptions, such as {"travel": "Trips, destinations and travel preferences"}. Names use lowercase letters, numbers, hyphens and underscores, up to 64 characters, and static and dynamic are taken.\n2. Buckets you leave out stay as they are, and organization-wide buckets can\'t be changed here.\n3. Read them with Get Profile, and name buckets in Buckets to return only those topics.\n\n## Output\nEvery bucket the profile now uses, each with its description.\n\nReference: https://supermemory.ai/docs/user-profiles/buckets',
    },
  ],
} as const satisfies BlockMeta
