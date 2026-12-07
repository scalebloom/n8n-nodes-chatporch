import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class ChatporchApi implements ICredentialType {
	name = 'chatporchApi';

	displayName = 'Chatporch API';

	icon: Icon = { light: 'file:../icons/chatporch.svg', dark: 'file:../icons/chatporch.dark.svg' };

	documentationUrl = 'https://www.chatporch.com/docs/api/';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			placeholder: 'e.g. cpk_...',
			description:
				'Create one in the Chatporch dashboard under Integrations. Only the account owner can create keys.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://app.chatporch.com/api/v1',
			url: '/me',
			method: 'GET',
		},
	};
}
