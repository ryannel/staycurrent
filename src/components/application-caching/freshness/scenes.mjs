// Freshness and invalidation's figures, in article order.
import { budgets, age } from './charts.mjs';
import { update, doubledelete, replica, absence, revision, ryw, regions } from './timelines.mjs';
import { outbox, dependents, local } from './flows.mjs';
export const scenes = { budgets, age, update, doubledelete, outbox, dependents, local, replica, regions, absence, revision, ryw };
