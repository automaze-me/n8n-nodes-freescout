import type { INodeProperties } from 'n8n-workflow';
import { embeddedPostReceive } from '../../GenericFunctions';

const show = { resource: ['mailbox'], operation: ['getCustomFields'] };

export const mailboxCustomFieldsDescription: INodeProperties[] = [
	{
		displayName: 'Mailbox Name or ID',
		name: 'mailboxId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getMailboxes' },
		default: '',
		description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		required: true,
		displayOptions: { show },
		hint: 'Requires the CustomFields FreeScout module',
		routing: {
			request: { method: 'GET', url: '=/mailboxes/{{$value}}/custom_fields' },
			output: { postReceive: [embeddedPostReceive('customFields')] },
		},
	},
];
