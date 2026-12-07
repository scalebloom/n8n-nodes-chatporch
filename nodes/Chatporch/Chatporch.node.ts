import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';
import { accountOperations } from './resources/account';
import { leadFields, leadOperations } from './resources/lead';
import { getAgents } from './shared/listSearch';

export class Chatporch implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Chatporch',
		name: 'chatporch',
		icon: { light: 'file:../../icons/chatporch.svg', dark: 'file:../../icons/chatporch.dark.svg' },
		group: ['input'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Read the leads your Chatporch AI chatbots capture',
		defaults: {
			name: 'Chatporch',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'chatporchApi',
				required: true,
			},
		],
		requestDefaults: {
			baseURL: 'https://app.chatporch.com/api/v1',
			// Error responses go to throwOnApiError, which shows the API's own message.
			ignoreHttpStatusErrors: true,
			headers: {
				Accept: 'application/json',
			},
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Account', value: 'account' },
					{ name: 'Lead', value: 'lead' },
				],
				default: 'lead',
			},
			...accountOperations,
			...leadOperations,
			...leadFields,
		],
	};

	methods = {
		listSearch: {
			getAgents,
		},
	};
}
