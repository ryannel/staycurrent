// Freshness and invalidation's figures, in article order.
import { budgets, age } from './charts.mjs';
import { update, doubledelete, replica, absence, revision, ryw, regions, failover, groups, race } from './timelines.mjs';
import { outbox, dependents, local } from './flows.mjs';
import { keys, slot } from './logs.mjs';
export const scenes = { budgets, age, update, doubledelete, keys, outbox, slot, failover, dependents, groups, local, race, replica, regions, absence, revision, ryw };
