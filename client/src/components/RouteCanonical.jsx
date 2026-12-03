import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

// Every route is served the same index.html, which hardcodes a canonical for
// "/". Google ignores it on the other routes, so keep the canonical link in
// sync with the current route: origin + pathname (no query string or hash).
function RouteCanonical() {
  const { pathname } = useLocation();

  useEffect(() => {
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', window.location.origin + pathname);
  }, [pathname]);

  return null;
}

export default RouteCanonical;
