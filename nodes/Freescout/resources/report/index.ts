import type { INodeProperties } from 'n8n-workflow';
import { presendReport } from '../../GenericFunctions';

const show = { resource: ['report'] };

export const reportDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show },
		options: [{ name: 'Get', value: 'get', action: 'Get a report' }],
		default: 'get',
	},
	{
		displayName: 'Report',
		name: 'reportName',
		type: 'options',
		options: [
			{ name: 'Conversations', value: 'conversations' },
			{ name: 'Productivity', value: 'productivity' },
			{ name: 'Satisfaction', value: 'satisfaction' },
			{ name: 'Time Tracking', value: 'time' },
		],
		default: 'conversations',
		displayOptions: { show },
		routing: {
			request: { method: 'GET', url: '=/reports/{{$value}}' },
			send: { preSend: [presendReport] },
		},
	},
	{
		displayName: 'Filters',
		name: 'reportFilters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show },
		options: [
			{
				displayName: 'Chart Grouping',
				name: 'groupBy',
				type: 'options',
				options: [
					{ name: 'Day', value: 'd' },
					{ name: 'Week', value: 'w' },
					{ name: 'Month', value: 'm' },
				],
				default: 'd',
			},
			{
				displayName: 'Chart Type',
				name: 'chartType',
				type: 'options',
				options: [
					{ name: 'Closed (Productivity)', value: 'closed' },
					{ name: 'Customers Helped (Productivity)', value: 'customers_helped' },
					{ name: 'Messages (Conversations)', value: 'messages' },
					{ name: 'New Conversations (Conversations)', value: 'new_conv' },
					{ name: 'Replies (Productivity)', value: 'replies' },
				],
				default: 'new_conv',
			},
			{ displayName: 'From', name: 'from', type: 'dateTime', default: '', description: 'Defaults to one week before "To"' },
			{
				displayName: 'Mailbox Name or ID',
				name: 'mailbox',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getMailboxes' },
				default: '',
				description:
					'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
			},
			{ displayName: 'Tag ID', name: 'tag', type: 'string', default: '', description: 'ID of the tag (requires the Tags module)' },
			{ displayName: 'To', name: 'to', type: 'dateTime', default: '', description: 'Defaults to today' },
			{
				displayName: 'Type',
				name: 'type',
				type: 'options',
				options: [
					{ name: 'Chat', value: 'chat' },
					{ name: 'Email', value: 'email' },
					{ name: 'Phone', value: 'phone' },
				],
				default: 'email',
			},
			{
				displayName: 'User Name or ID',
				name: 'user',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getUsers' },
				default: '',
				description:
					'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
				hint: 'Only used by the productivity report',
			},
		],
	},
];
