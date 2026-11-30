import type { INodeProperties } from 'n8n-workflow';
import { presendUserDelete, writeResponsePostReceive } from '../../GenericFunctions';

const show = { resource: ['user'], operation: ['delete'] };

export const userDeleteDescription: INodeProperties[] = [
	{
		displayName: 'User ID',
		name: 'userId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show },
		routing: {
			request: { method: 'DELETE', url: '=/users/{{$value}}' },
			send: { preSend: [presendUserDelete] },
			output: { postReceive: [writeResponsePostReceive] },
		},
	},
	{
		displayName: 'By User Name or ID',
		name: 'byUserId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getUsers' },
		default: '',
		required: true,
		displayOptions: { show },
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		hint: 'The user performing the deletion',
		routing: { send: { type: 'query', property: 'byUserId' } },
	},
	{
		displayName: 'Reassign Conversations',
		name: 'reassign',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true },
		placeholder: 'Add Reassignment',
		default: {},
		displayOptions: { show },
		description: 'Per mailbox: who takes over the conversations assigned to the deleted user',
		options: [
			{
				displayName: 'Reassignment',
				name: 'entries',
				values: [
					{
						displayName: 'Mailbox Name or ID',
						name: 'mailboxId',
						type: 'options',
						typeOptions: { loadOptionsMethod: 'getMailboxes' },
						default: '',
						description:
							'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
					},
					{
						displayName: 'New Assignee Name or ID',
						name: 'assigneeId',
						type: 'options',
						typeOptions: { loadOptionsMethod: 'getUsers' },
						default: '',
						description:
							'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
					},
				],
			},
		],
	},
];
