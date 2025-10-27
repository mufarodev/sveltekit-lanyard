import type {
	GatewayActivity,
	GatewayActivityTimestamps,
	APIUser,
	Snowflake
} from 'discord-api-types/v10';

export type LanyardConnectionType = 'rest' | 'ws';

export namespace LanyardGeneric {
	export type Activity = GatewayActivity;

	export type KV = {
		[key: string]: string;
	};

	export type SpotifyData = {
		track_id: string;
		timestamps: GatewayActivityTimestamps;
		song: string;
		artist: string;
		album_art_url: string;
		album: string;
	};

	export type DiscordStatus = 'online' | 'dnd' | 'idle' | 'offline';

	export type DiscordUser = Exclude<
		APIUser,
		'email' | 'system' | 'mfa_enabled' | 'locale' | 'premium_type' | 'flags' | 'avatar_decoration'
	>;

	type UserIconFileType = 'png' | 'jpg' | 'jpeg' | 'webp' | 'gif';

	export type UserIconQuicklink = `https://api.lanyard.rest/${Snowflake}.${UserIconFileType}`;
}

export type LanyardBasePresence = {
	active_on_discord_mobile: boolean;
	active_on_discord_desktop: boolean;
	active_on_discord_embedded: boolean;
	active_on_discord_web: boolean;
	kv: LanyardGeneric.KV;
	discord_user: LanyardGeneric.DiscordUser;
	discord_status: LanyardGeneric.DiscordStatus;
	activities: Array<LanyardGeneric.Activity>;
};

export type LanyardSpotifyPresence<T extends boolean> = {
	listening_to_spotify: T;
	spotify: T extends true ? LanyardGeneric.SpotifyData : null;
};

export type LanyardPresenceData = LanyardBasePresence & LanyardSpotifyPresence<true | false>;

export namespace LanyardRestApi {
	export type Routes = {
		getUserPresence: (userId: Snowflake) => `/v1/users/${Snowflake}`;
		putKvPair: (userId: Snowflake, key: string) => `/v1/users/${Snowflake}/kv/${string}`;
		patchKv: (userId: Snowflake, key: string) => `/v1/users/${Snowflake}/kv`;
		deleteKvPair: (userId: Snowflake, key: string) => `/v1/users/${Snowflake}/kv/${string}`;
	};

	export type ResponseError = {
		message: string;
		code: string;
	};

	export type Response =
		| {
				success: true;
				data: LanyardPresenceData;
		  }
		| {
				success: false;
				error: LanyardRestApi.ResponseError;
		  };
}

export namespace LanyardWebSocketApi {
	export enum OpCode {
		EVENT,
		HELLO,
		INITIALIZE,
		HEARTBEAT
	}

	export enum ErrorCode {
		UNKNOWN_OPCODE = 4004,
		REQUIRES_DATA_OBJECT = 4005,
		INVALID_PAYLOAD = 4006
	}

	export type EventType = 'INIT_STATE' | 'PRESENCE_UPDATE';

	export type SubscribeToOne = { subscribe_to_id: string };
	export type SubscribeToMany = { subscribe_to_ids: string[] };
	export type SubscribeToAll = { subscribe_to_all: boolean };
	export type UserSubscriptionScope = SubscribeToOne | SubscribeToMany | SubscribeToAll;

	export type SubscriptionScopeData<T extends UserSubscriptionScope> = T extends SubscribeToOne
		? LanyardPresenceData
		: T extends SubscribeToMany | SubscribeToAll
			? Record<string, LanyardPresenceData>
			: never;

	export interface Payload<Data> {
		op: OpCode;
		d: Data;
		sec?: number;
		t?: EventType;
	}

	export interface HelloRecvPayload extends Payload<{ heartbeat_interval: number }> {
		op: OpCode.HELLO;
	}

	export interface InitStateRecvPayload<T extends UserSubscriptionScope = UserSubscriptionScope>
		extends Payload<SubscriptionScopeData<T>> {
		op: OpCode.EVENT;
		t: 'INIT_STATE';
	}

	export interface PresenceUpdateRecvPayload {
		op: OpCode.EVENT;
		t: 'PRESENCE_UPDATE';
		d: LanyardPresenceData;
	}

	export type EventRecvPayload = InitStateRecvPayload | PresenceUpdateRecvPayload;

	export interface InitializeSendPayload extends Payload<UserSubscriptionScope> {
		op: OpCode.INITIALIZE;
	}

	export interface HeartbeatSendPayload {
		op: OpCode.HEARTBEAT;
	}
}

export namespace LanyardClient {
	export type RestOptions = {
		connectionType: 'rest';
		userId: Snowflake;
		polling?: boolean;
		pollingInterval?: number;
		apiUrl?: string;
	};

	export type WebSocketOptions<
		T extends LanyardWebSocketApi.UserSubscriptionScope = LanyardWebSocketApi.UserSubscriptionScope
	> = {
		connectionType: 'ws';
		subscriptionScope: T;
		maxReconnectAttempts?: number;
		reconnectDelay?: number;
		wsUrl?: string;
	};

	export type Options = RestOptions | WebSocketOptions<LanyardWebSocketApi.UserSubscriptionScope>;

	export type RestReturn = {
		data: LanyardPresenceData | null;
		error: LanyardRestApi.ResponseError | null;
		loading: boolean;
		refetch: () => Promise<void>;
	};

	export type WebSocketReturn<T extends LanyardWebSocketApi.UserSubscriptionScope> = {
		data: LanyardWebSocketApi.SubscriptionScopeData<T> | null;
		error: string | null;
		connected: boolean;
		initState: LanyardWebSocketApi.InitStateRecvPayload<T> | null;
		lastUpdate: LanyardWebSocketApi.PresenceUpdateRecvPayload | null;
	};

	export type Return<T extends Options> = T extends RestOptions
		? RestReturn
		: T extends WebSocketOptions<infer U>
			? WebSocketReturn<U>
			: never;
}
