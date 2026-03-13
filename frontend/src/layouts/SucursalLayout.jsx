import MundoCelLayout from './MundoCelLayout.jsx';
import IGOLayout from './IGOLayout.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function SucursalLayout() {
  const { sucursalId } = useAuth();
  if (sucursalId === 2) {
    return <IGOLayout />;
  }
  return <MundoCelLayout />;
}


