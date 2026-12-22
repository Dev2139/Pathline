import { useEffect, useRef } from 'react';

// The host owns the router and sidebar. Keep confirmation local to an open editor.
export function useUnsavedChanges(dirty: boolean) {
  const saved = useRef(false);
  useEffect(() => {
    saved.current = false;
    if (!dirty) return;
    const guard = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const navigate = (e: Event) => {
      if (!saved.current && !window.confirm('Discard unsaved changes?')) e.preventDefault();
    };
    window.addEventListener('beforeunload', guard);
    window.addEventListener('pathline:admin-navigation', navigate);
    return () => {
      window.removeEventListener('beforeunload', guard);
      window.removeEventListener('pathline:admin-navigation', navigate);
    };
  }, [dirty]);
  return () => {
    saved.current = true;
  };
}
