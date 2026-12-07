import type {
	IDataObject,
	IExecuteSingleFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	RequestPath,
	WithRequestTarget,
} from 'n8n-workflow';
import { requestUrl } from 'n8n-workflow';

export async function chatporchApiRequest(
	this: IHookFunctions | IExecuteSingleFunctions | ILoadOptionsFunctions,
	method: IHttpRequestMethods,
	path: RequestPath,
	body?: IDataObject,
): Promise<IDataObject> {
	const options: WithRequestTarget<IHttpRequestOptions> = {
		method,
		url: requestUrl`https://app.chatporch.com/api/v1${path}`,
		json: true,
		...(body ? { body } : {}),
	};
	return (await this.helpers.httpRequestWithAuthentication.call(
		this,
		'chatporchApi',
		options,
	)) as IDataObject;
}
