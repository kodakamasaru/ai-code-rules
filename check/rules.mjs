import { RULES as NO_COMMENTS } from '../rules/no-comments/rule.mjs';
import { RULES as NO_INSTRUCTIONS } from '../rules/no-instructions/rule.mjs';

export const RULES = [...NO_COMMENTS, ...NO_INSTRUCTIONS];
