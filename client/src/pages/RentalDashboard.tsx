import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import TenantDashboard from './TenantDashboard';

const RentalDashboard = () => {
    const { user } = useAuth();
    if (!user) return <Navigate to="/" replace />;
    if (user.role === 'tenant') return <TenantDashboard />;
    return <Navigate to="/" replace />;
};

export default RentalDashboard;
