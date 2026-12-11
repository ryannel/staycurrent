// Freshness and invalidation's figures, in article order.
import { budgets, age } from './charts.mjs';
import { update, doubledelete, replica, absence, revision, ryw, regions, groups } from './timelines.mjs';
import { outbox, dependents, local } from './flows.mjs';
import { keys } from './logs.mjs';
export const scenes = { budgets, age, update, doubledelete, outbox, keys, dependents, groups, absence, replica, ryw, local, regions, revision };
