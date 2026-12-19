import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import TenantDashboard from './TenantDashboard';
import UserRentalDashboard from './UserRentalDashboard';

const RentalDashboard = () => {
    const { user } = useAuth();
    if (!user) return <Navigate to="/" replace />;
    if (user.role === 'tenant') return <TenantDashboard />;
    return <UserRentalDashboard />;
};

export default RentalDashboard;
