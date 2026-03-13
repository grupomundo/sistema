import { Outlet } from 'react-router-dom';
import Layout from '../components/Layout/Layout.jsx';
import '../themes/mundocel.css';

export default function MundoCelLayout() {
  return (
    <div className="theme-shell theme-mundocel">
      <Layout>
        <Outlet />
      </Layout>
    </div>
  );
}


