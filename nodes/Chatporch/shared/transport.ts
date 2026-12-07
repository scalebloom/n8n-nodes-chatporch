import type {
	Failure,
	IDataObject,
	IExecuteSingleFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	IN8nHttpFullResponse,
	INode,
	INodeExecutionData,
	JsonObject,
	RequestPath,
	WithRequestTarget,
} from 'n8n-workflow';
import { NodeApiError, requestUrl } from 'n8n-workflow';

type Context = IHookFunctions | IExecuteSingleFunctions | ILoadOptionsFunctions;

export type ApiResponse = { statusCode: number; body: IDataObject };

function failureFor(status: number): Failure | undefined {
	if (status === 401) return { cause: 'credential-invalid' };
	if (status === 429) return { cause: 'rate-limited' };
	if (status >= 400 && status < 500) return { cause: 'configuration-invalid' };
	return undefined;
}

// n8n replaces a 4xx message with a generic one per status ("The resource you are
// requesting could not be found"); the API's `error` field says what was wrong.
export function apiError(
	node: INode,
	response: ApiResponse,
	overrides: { message?: string; description?: string } = {},
): NodeApiError {
	const { error } = response.body;
	return new NodeApiError(node, response.body as JsonObject, {
		message: typeof error === 'string' && response.statusCode < 500 ? error : undefined,
		httpCode: String(response.statusCode),
		failure: failureFor(response.statusCode),
		...overrides,
	});
}

// Never throws on an HTTP status, so callers can branch on the API's `code`.
// Rethrowing a NodeApiError from httpRequestWithAuthentication can't change its
// message: the NodeApiError constructor hands an existing one back unchanged.
export async function chatporchApiResponse(
	this: Context,
	method: IHttpRequestMethods,
	path: RequestPath,
	body?: IDataObject,
): Promise<ApiResponse> {
	const options: WithRequestTarget<IHttpRequestOptions> = {
		method,
		url: requestUrl`https://app.chatporch.com/api/v1${path}`,
		json: true,
		returnFullResponse: true,
		ignoreHttpStatusErrors: true,
		...(body ? { body } : {}),
	};
	const response = (await this.helpers.httpRequestWithAuthentication.call(
		this,
		'chatporchApi',
		options,
	)) as IN8nHttpFullResponse;
	const data = response.body;
	return {
		statusCode: response.statusCode,
		body: data && typeof data === 'object' && !Array.isArray(data) ? (data as IDataObject) : {},
	};
}

export async function chatporchApiRequest(
	this: Context,
	method: IHttpRequestMethods,
	path: RequestPath,
	body?: IDataObject,
): Promise<IDataObject> {
	const response = await chatporchApiResponse.call(this, method, path, body);
	if (response.statusCode >= 400) throw apiError(this.getNode(), response);
	return response.body;
}

// First postReceive of every declarative operation (requestDefaults sets
// ignoreHttpStatusErrors, so error responses reach it).
export async function throwOnApiError(
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	if (response.statusCode >= 400) {
		const body = response.body as IDataObject | undefined;
		throw apiError(this.getNode(), {
			statusCode: response.statusCode,
			body: body && typeof body === 'object' ? body : {},
		});
	}
	return items;
}
