import { useEffect } from 'react';

/**
 * Hook para cambiar el favicon dinámicamente
 * @param {string} faviconPath - Ruta del favicon
 */
export const useFavicon = (faviconPath) => {
  useEffect(() => {
    if (!faviconPath) return;

    // Buscar el link del favicon existente
    let link = document.querySelector("link[rel*='icon']");
    
    if (!link) {
      // Si no existe, crear uno nuevo
      link = document.createElement('link');
      link.rel = 'icon';
      document.getElementsByTagName('head')[0].appendChild(link);
    }

    // Actualizar la ruta del favicon
    link.href = faviconPath;
  }, [faviconPath]);
};

export default useFavicon;
