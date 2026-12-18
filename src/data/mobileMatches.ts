import { fetch } from "expo/fetch";
import { apiUrl } from "./config";
import { session } from "./session";
import { createMatches } from "./matches";
import { createActivity } from "./activity";
import { createFootball } from "./football";
import { createMarkets } from "./markets";

export const matches = createMatches(apiUrl, fetch, session.currentToken);
export const activity = createActivity(apiUrl, fetch, session.currentToken);
export const football = createFootball(apiUrl, fetch, session.currentToken);
export const markets = createMarkets(apiUrl, fetch, session.currentToken);
