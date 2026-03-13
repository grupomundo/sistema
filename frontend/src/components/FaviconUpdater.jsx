import { useFavicon } from '../hooks/useFavicon';
import { useAuth } from '../contexts/AuthContext';

/**
 * Componente que actualiza el favicon según la sucursal actual
 */
export default function FaviconUpdater() {
  const { logoPath } = useAuth();
  
  // Usar el mismo logo como favicon
  useFavicon(logoPath);

  return null; // Este componente no renderiza nada
}
