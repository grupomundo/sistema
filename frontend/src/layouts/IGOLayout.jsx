import { Outlet } from 'react-router-dom';
import Layout from '../components/Layout/Layout.jsx';
import '../themes/igo.css';

export default function IGOLayout() {
  return (
    <div className="theme-shell theme-igo">
      <Layout>
        <Outlet />
      </Layout>
    </div>
  );
}


