import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useErpStore } from '../../store/useErpStore';
import { UserRole } from '../../types';

interface RoleGuardProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({ allowedRoles, children }) => {
  const { isAuthenticated, currentUser, currentRole } = useErpStore();
  const location = useLocation();

  // If no authenticated user session exists, redirect to login
  if (!isAuthenticated || !currentUser?.id) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Authorization follows the active role, never a cached identity override.
  // This prevents a role switch or stale profile data from granting extra access.
  const hasAccess = allowedRoles.includes(currentRole);

  if (!hasAccess) {
    return <Navigate to="/access-denied" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};
