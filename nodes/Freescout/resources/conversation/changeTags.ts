import type { INodeProperties } from 'n8n-workflow';
import { presendAddTags, presendRemoveTags, tagChangePostReceive } from '../../GenericFunctions';

const showAdd = { resource: ['conversation'], operation: ['addTags'] };
const showRemove = { resource: ['conversation'], operation: ['removeTags'] };

const tagsField = (show: typeof showAdd, description: string): INodeProperties => ({
	displayName: 'Tags',
	name: 'tags',
	type: 'string',
	typeOptions: { multipleValues: true },
	default: [],
	required: true,
	displayOptions: { show },
	description,
});

/**
 * Add Tags / Remove Tags: FreeScout's API can only replace the whole tag list
 * (PUT /conversations/{id}/tags), so the preSend hook reads the current tags first
 * and sends the merged list.
 */
export const conversationChangeTagsDescription: INodeProperties[] = [
	{
		displayName: 'Conversation ID',
		name: 'conversationId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: showAdd },
		routing: {
			request: { method: 'PUT', url: '=/conversations/{{$value}}/tags' },
			send: { preSend: [presendAddTags] },
			output: { postReceive: [tagChangePostReceive] },
		},
	},
	tagsField(showAdd, 'Tag names to add. Existing tags are kept; missing tags are created.'),
	{
		displayName: 'Conversation ID',
		name: 'conversationId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: showRemove },
		routing: {
			request: { method: 'PUT', url: '=/conversations/{{$value}}/tags' },
			send: { preSend: [presendRemoveTags] },
			output: { postReceive: [tagChangePostReceive] },
		},
	},
	tagsField(showRemove, 'Tag names to remove (case-insensitive). Other tags are kept.'),
];
