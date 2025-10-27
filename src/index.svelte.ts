import {
	type LanyardPresenceData,
	type LanyardRestApi,
	type LanyardClient,
	type LanyardGeneric,
	LanyardWebSocketApi
} from './types.js';
import { BROWSER } from 'esm-env';

const DEFAULT_REST_URL = 'https://api.lanyard.rest/v1';
const DEFAULT_WS_URL = 'wss://api.lanyard.rest/socket';

type RestState =
	| { status: 'hydrating' } // SSR->client transition
	| { status: 'idle' }
	| { status: 'loading' }
	| { status: 'success'; data: LanyardPresenceData }
	| { status: 'error'; error: LanyardRestApi.ResponseError }
	| { status: 'network_error'; error: string };

type WebSocketState<T extends LanyardWebSocketApi.UserSubscriptionScope> =
	| { status: 'disconnected' }
	| { status: 'connecting' }
	| {
			status: 'connected';
			data: LanyardWebSocketApi.SubscriptionScopeData<T>;
			initState: LanyardWebSocketApi.InitStateRecvPayload<T>;
	  }
	| { status: 'error'; error: string };

export function useLanyard<T extends LanyardClient.Options>(options: T): LanyardClient.Return<T> {
	if (options.connectionType === 'rest') {
		let state = $state<RestState>({ status: BROWSER ? 'idle' : 'hydrating' });
		let pollingIntervalId: ReturnType<typeof setInterval> | null = null;

		const apiUrl = options.apiUrl ?? DEFAULT_REST_URL;

		const refetch = async () => {
			if (!BROWSER) {
				return;
			}

			state = { status: 'loading' };

			try {
				const response = await fetch(`${apiUrl}/users/${options.userId}`);

				if (!response.ok) {
					state = {
						status: 'network_error',
						error: `HTTP ${response.status}: ${response.statusText}`
					};
					return;
				}

				const result: LanyardRestApi.Response = await response.json();

				if (result.success) {
					state = { status: 'success', data: result.data };
				} else {
					state = { status: 'error', error: result.error };
				}
			} catch (err: unknown) {
				const errorMessage = err instanceof Error ? err.message : 'Unknown network error';
				state = {
					status: 'network_error',
					error: errorMessage
				};
			}
		};

		$effect(() => {
			if (BROWSER) {
				refetch();

				if (options.polling) {
					const interval = options.pollingInterval ?? 5000;
					pollingIntervalId = setInterval(() => {
						refetch();
					}, interval);
				}
			}

			return () => {
				if (pollingIntervalId) {
					clearInterval(pollingIntervalId);
					pollingIntervalId = null;
				}
			};
		});

		return {
			get data() {
				return state.status === 'success' ? state.data : null;
			},
			get error() {
				return state.status === 'error'
					? state.error
					: state.status === 'network_error'
						? { message: state.error, code: 'NETWORK_ERROR' }
						: null;
			},
			get loading() {
				return state.status === 'loading' || state.status === 'hydrating';
			},
			refetch: () => refetch()
		} as LanyardClient.Return<T>;
	} else {
		const wsOptions =
			options as LanyardClient.WebSocketOptions<LanyardWebSocketApi.UserSubscriptionScope>;

		type SubscriptionScope = typeof wsOptions.subscriptionScope;

		let state = $state<WebSocketState<SubscriptionScope>>({
			status: BROWSER ? 'disconnected' : 'disconnected'
		});
		let lastUpdate = $state<LanyardWebSocketApi.PresenceUpdateRecvPayload | null>(null);

		const maxReconnectAttempts = wsOptions.maxReconnectAttempts ?? 3;
		const reconnectDelay = wsOptions.reconnectDelay ?? 1000;
		const wsUrl = wsOptions.wsUrl ?? DEFAULT_WS_URL;
		let reconnectAttempts = 0;
		let heartbeatIntervalId: ReturnType<typeof setInterval> | null = null;
		let reconnectTimeoutId: ReturnType<typeof setTimeout> | null = null;

		const connect = () => {
			if (!BROWSER) {
				return () => {};
			}

			state = { status: 'connecting' };
			const ws = new WebSocket(wsUrl);

			ws.onopen = () => {
				reconnectAttempts = 0;
				ws.send(
					JSON.stringify({
						op: LanyardWebSocketApi.OpCode.INITIALIZE,
						d: wsOptions.subscriptionScope
					} satisfies LanyardWebSocketApi.InitializeSendPayload)
				);
			};

			ws.onmessage = (event) => {
				const payload = JSON.parse(event.data);

				if (payload.op === LanyardWebSocketApi.OpCode.HELLO) {
					const helloPayload = payload as LanyardWebSocketApi.HelloRecvPayload;
					const heartbeatInterval = helloPayload.d.heartbeat_interval;

					if (heartbeatIntervalId) {
						clearInterval(heartbeatIntervalId);
					}

					heartbeatIntervalId = setInterval(() => {
						if (ws.readyState === WebSocket.OPEN) {
							ws.send(
								JSON.stringify({
									op: LanyardWebSocketApi.OpCode.HEARTBEAT
								} satisfies LanyardWebSocketApi.HeartbeatSendPayload)
							);
						}
					}, heartbeatInterval);
				} else if (payload.t === 'INIT_STATE') {
					state = {
						status: 'connected',
						data: payload.d,
						initState: payload
					};
				} else if (payload.t === 'PRESENCE_UPDATE') {
					lastUpdate = payload;

					if (state.status === 'connected') {
						if ('subscribe_to_id' in wsOptions.subscriptionScope) {
							if (payload.d.discord_user.id === wsOptions.subscriptionScope.subscribe_to_id) {
								state = {
									status: 'connected',
									data: payload.d as LanyardWebSocketApi.SubscriptionScopeData<SubscriptionScope>,
									initState: state.initState
								};
							}
						} else if (
							'subscribe_to_ids' in wsOptions.subscriptionScope ||
							'subscribe_to_all' in wsOptions.subscriptionScope
						) {
							const currentData = state.data as Record<string, LanyardPresenceData>;
							state = {
								status: 'connected',
								data: {
									...currentData,
									[payload.d.discord_user.id]: payload.d
								} as LanyardWebSocketApi.SubscriptionScopeData<SubscriptionScope>,
								initState: state.initState
							};
						}
					}
				}
			};

			ws.onerror = () => {
				state = { status: 'error', error: 'WebSocket connection error' };
			};

			ws.onclose = () => {
				if (heartbeatIntervalId) {
					clearInterval(heartbeatIntervalId);
					heartbeatIntervalId = null;
				}

				state = { status: 'disconnected' };

				if (reconnectAttempts < maxReconnectAttempts) {
					reconnectAttempts++;
					reconnectTimeoutId = setTimeout(() => {
						connect();
					}, reconnectDelay);
				}
			};

			return () => {
				if (heartbeatIntervalId) {
					clearInterval(heartbeatIntervalId);
					heartbeatIntervalId = null;
				}
				if (reconnectTimeoutId) {
					clearTimeout(reconnectTimeoutId);
					reconnectTimeoutId = null;
				}
				ws.close();
			};
		};

		$effect(() => {
			const cleanup = connect();
			return cleanup;
		});

		return {
			get data() {
				return state.status === 'connected' ? state.data : null;
			},
			get error() {
				return state.status === 'error' ? state.error : null;
			},
			get connected() {
				return state.status === 'connected';
			},
			get initState() {
				return state.status === 'connected' ? state.initState : null;
			},
			get lastUpdate() {
				return lastUpdate;
			}
		} as LanyardClient.Return<T>;
	}
}

export type {
	LanyardPresenceData,
	LanyardGeneric,
	LanyardRestApi,
	LanyardWebSocketApi,
	LanyardClient
};
