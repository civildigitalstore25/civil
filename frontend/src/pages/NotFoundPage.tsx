import React from 'react';
import { Navigate } from 'react-router-dom';

/** Unknown product/category slugs redirect home (per store policy). */
export const NotFoundPage: React.FC = () => <Navigate to="/" replace />;

export default NotFoundPage;
