import { useOutletContext } from 'react-router-dom';
import type { XAppDetails } from '../../../shared/types';

// The layout handles loading and errors while the child route checks access.
export function useXAppDetails() {
  return useOutletContext<XAppDetails | undefined>();
}
