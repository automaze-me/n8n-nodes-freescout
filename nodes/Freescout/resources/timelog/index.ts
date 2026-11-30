import type { INodeProperties } from 'n8n-workflow';
import { timelogCreateDescription } from './create';
import { timelogGetAllDescription } from './getAll';

const show = { resource: ['timelog'] };

export const timelogDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show },
		options: [
			{ name: 'Create', value: 'create', action: 'Create a timelog' },
			{ name: 'Get Many', value: 'getAll', action: 'Get many timelogs' },
		],
		default: 'create',
	},
	...timelogCreateDescription,
	...timelogGetAllDescription,
];
