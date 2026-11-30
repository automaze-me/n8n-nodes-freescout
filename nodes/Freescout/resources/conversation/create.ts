import type { INodeProperties } from 'n8n-workflow';
import { presendConversationBody, writeResponsePostReceive } from '../../GenericFunctions';

const show = { resource: ['conversation'], operation: ['create'] };

export const conversationCreateDescription: INodeProperties[] = [
	{
		displayName: 'Mailbox Name or ID',
		name: 'mailboxId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getMailboxes' },
		default: '',
		required: true,
		displayOptions: { show },
		routing: { send: { type: 'body', property: 'mailboxId' } },
		description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},
	{
		displayName: 'Type',
		name: 'type',
		type: 'options',
		options: [
			{ name: 'Email', value: 'email' },
			{ name: 'Phone', value: 'phone' },
			{ name: 'Chat', value: 'chat' },
		],
		default: 'email',
		required: true,
		displayOptions: { show },
		routing: { send: { type: 'body', property: 'type' } },
	},
	{
		displayName: 'Subject',
		name: 'subject',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show },
		routing: { send: { type: 'body', property: 'subject' } },
	},
	{
		displayName: 'Customer Email',
		name: 'customerEmail',
		type: 'string',
		placeholder: 'name@email.com',
		default: '',
		required: true,
		displayOptions: { show },
		routing: { send: { type: 'body', property: 'customer.email' } },
		description: 'Email of the customer; a customer is created if none matches',
	},
	{
		displayName: 'Thread Input',
		name: 'threadInputMode',
		type: 'options',
		noDataExpression: true,
		options: [
			{ name: 'Fields', value: 'fields', description: 'Define threads with the fields below' },
			{ name: 'JSON', value: 'json', description: 'Provide a raw threads array as JSON' },
		],
		default: 'fields',
		displayOptions: { show },
		description: "How to define the conversation's initial thread(s)",
	},
	{
		displayName: 'Threads',
		name: 'threadsUi',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true, sortable: true },
		placeholder: 'Add Thread',
		default: {},
		displayOptions: { show: { ...show, threadInputMode: ['fields'] } },
		description: 'At least one thread is required. The newest thread goes first.',
		options: [
			{
				name: 'thread',
				displayName: 'Thread',
				// Only 4 inline fields, so they are NOT force-alphabetized by the n8n
				// lint rule (node-param-fixed-collection-type-unsorted-items only
				// applies at 5+ items) — this lets "Options" sit last. Keep it at 4:
				// adding a 5th inline field would trigger alphabetical reordering.
				// NOTE: do not run `n8n-node lint --fix` on this file — its
				// fixed-collection sort fixer is destructive.
				values: [
					{
						displayName: 'Type',
						name: 'type',
						type: 'options',
						options: [
							{ name: 'Message (User Reply)', value: 'message' },
							{ name: 'Note (Internal Note)', value: 'note' },
							{ name: 'Customer (Customer Reply)', value: 'customer' },
						],
						default: 'message',
					},
					{
						displayName: 'Text',
						name: 'text',
						type: 'string',
						typeOptions: { rows: 3 },
						default: '',
						description: 'The thread body',
					},
					{
						displayName: 'User Name or ID',
						name: 'user',
						type: 'options',
						typeOptions: { loadOptionsMethod: 'getUsers' },
						default: '',
						displayOptions: { show: { type: ['message', 'note'] } },
						description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
						hint: 'The agent adding the thread (required for message/note)',
					},
					{
						displayName: 'Options',
						name: 'options',
						type: 'collection',
						placeholder: 'Add option',
						default: {},
						options: [
							{
								displayName: 'BCC',
								name: 'bcc',
								type: 'string',
								typeOptions: { multipleValues: true },
								default: [],
								description: 'BCC email addresses',
							},
							{
								displayName: 'CC',
								name: 'cc',
								type: 'string',
								typeOptions: { multipleValues: true },
								default: [],
								description: 'CC email addresses',
							},
							{
								displayName: 'Customer Email',
								name: 'customerEmail',
								type: 'string',
								placeholder: 'name@email.com',
								default: '',
								description:
									'For a customer reply: the customer sending it; defaults to the conversation customer if left blank',
							},
							{
								displayName: 'Imported',
								name: 'imported',
								type: 'boolean',
								default: false,
								description:
									'Whether to suppress outgoing emails and notifications for this thread',
							},
							{
								displayName: 'State',
								name: 'state',
								type: 'options',
								options: [
									{ name: 'Published', value: 'published' },
									{ name: 'Draft', value: 'draft' },
								],
								default: 'published',
							},
						],
					},
				],
			},
		],
	},
	{
		displayName: 'Threads (JSON)',
		name: 'threadsJson',
		type: 'json',
		default: '=[{ "text": "Message body", "type": "message", "user": 1 }]',
		displayOptions: { show: { ...show, threadInputMode: ['json'] } },
		description:
			'Raw threads array (newest first). Each: {text, type: customer|message|note, user or customer}.',
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show },
		options: [
			{
				displayName: 'Assign To Name or ID',
				name: 'assignTo',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getUsers' },
				default: '',
				description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
				routing: { send: { type: 'body', property: 'assignTo' } },
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: [
					{ name: 'Active', value: 'active' },
					{ name: 'Pending', value: 'pending' },
					{ name: 'Closed', value: 'closed' },
				],
				default: 'active',
				routing: { send: { type: 'body', property: 'status' } },
			},
			{
				displayName: 'Imported',
				name: 'imported',
				type: 'boolean',
				default: false,
				description:
					'Whether to suppress outgoing emails, notifications, auto replies and workflows',
				routing: { send: { type: 'body', property: 'imported' } },
			},
			{
				displayName: 'Created At',
				name: 'createdAt',
				type: 'dateTime',
				default: '',
				routing: { send: { type: 'body', property: 'createdAt' } },
			},
		],
	},
	{
		displayName: 'Send',
		name: 'presendMarker',
		type: 'hidden',
		default: '',
		displayOptions: { show },
		routing: {
			request: { method: 'POST', url: '/conversations' },
			output: { postReceive: [writeResponsePostReceive] },
			send: { preSend: [presendConversationBody] },
		},
	},
];
