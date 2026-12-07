import type {
	IDataObject,
	IExecuteSingleFunctions,
	INodeExecutionData,
	INodeProperties,
} from 'n8n-workflow';
import { agentLocator } from '../shared/descriptions';
import { throwOnApiError } from '../shared/transport';

const showForGetMany = { resource: ['lead'], operation: ['getAll'] };

const LEAD_FIELDS = [
	{ name: 'Chatbot Key', value: 'agentKey' },
	{ name: 'Chatbot Name', value: 'agentName' },
	{ name: 'Conversation ID', value: 'conversationId' },
	{ name: 'Created At', value: 'createdAt' },
	{ name: 'Email', value: 'email' },
	{ name: 'Message', value: 'message' },
	{ name: 'Name', value: 'name' },
	{ name: 'Page URL', value: 'pageUrl' },
	{ name: 'Phone', value: 'phone' },
	{ name: 'Transcript', value: 'transcript' },
];

// Everything except the transcript and conversation ID, which are the bulky
// or rarely needed fields.
const SIMPLIFIED_FIELDS = [
	'id',
	'name',
	'email',
	'phone',
	'message',
	'pageUrl',
	'agentKey',
	'agentName',
	'createdAt',
];

async function formatLeads(
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
): Promise<INodeExecutionData[]> {
	const output = this.getNodeParameter('output', 'simplified') as string;
	if (output === 'raw') return items;
	const fields =
		output === 'simplified'
			? SIMPLIFIED_FIELDS
			: ['id', ...(this.getNodeParameter('fields', []) as string[])];
	return items.map((item) => {
		const json: IDataObject = {};
		for (const field of fields) {
			if (field in item.json) json[field] = item.json[field];
		}
		return { ...item, json };
	});
}

export const leadOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['lead'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get many leads, newest first',
				action: 'Get many leads',
				routing: {
					request: { method: 'GET', url: '/leads' },
					output: {
						postReceive: [
							throwOnApiError,
							{ type: 'rootProperty', properties: { property: 'items' } },
							formatLeads,
						],
					},
				},
			},
		],
		default: 'getAll',
	},
];

export const leadFields: INodeProperties[] = [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		displayOptions: { show: showForGetMany },
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		routing: {
			send: {
				paginate: '={{ $value }}',
				type: 'query',
				property: 'limit',
				value: '100',
			},
			operations: {
				pagination: {
					type: 'generic',
					properties: {
						continue: '={{ !!$response.body.nextCursor }}',
						request: {
							qs: {
								cursor: '={{ $response.body.nextCursor }}',
							},
						},
					},
				},
			},
		},
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		displayOptions: { show: { ...showForGetMany, returnAll: [false] } },
		typeOptions: { minValue: 1, maxValue: 100 },
		default: 50,
		description: 'Max number of results to return',
		routing: {
			send: { type: 'query', property: 'limit' },
			output: { maxResults: '={{ $value }}' },
		},
	},
	{
		displayName: 'Output',
		name: 'output',
		type: 'options',
		displayOptions: { show: showForGetMany },
		options: [
			{
				name: 'Simplified',
				value: 'simplified',
				description: 'The contact details, page and chatbot, without the chat transcript',
			},
			{
				name: 'Raw',
				value: 'raw',
				description: 'Every field, including the chat transcript',
			},
			{
				name: 'Selected Fields',
				value: 'fields',
				description: 'Only the fields you pick. The lead ID is always included.',
			},
		],
		default: 'simplified',
	},
	{
		displayName: 'Fields',
		name: 'fields',
		type: 'multiOptions',
		displayOptions: { show: { ...showForGetMany, output: ['fields'] } },
		options: LEAD_FIELDS,
		default: [],
		description: 'Fields to include in each lead',
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		displayOptions: { show: showForGetMany },
		default: {},
		options: [
			{
				...agentLocator,
				routing: {
					send: { type: 'query', property: 'agentKey', value: '={{ $value }}' },
				},
			},
		],
	},
];
