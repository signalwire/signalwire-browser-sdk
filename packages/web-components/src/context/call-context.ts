/**
 * Context for sharing Call object between call-media components.
 * Provides call instance from parent <call-media> to child components.
 */

import { createContext } from '@lit/context';
import type { Call } from '../types/index.js';

/**
 * Context key for Call object sharing.
 * Used by call-media (provider) and participants/self-media (consumers).
 */
export const callContext = createContext<Call | undefined>('call');
