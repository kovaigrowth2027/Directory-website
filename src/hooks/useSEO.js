import { useEffect } from 'react';
import { setPageSEO } from '../utils/seoHelper';

export function useSEO(title, description) {
  useEffect(() => {
    setPageSEO({ title, description });
  }, [title, description]);
}
