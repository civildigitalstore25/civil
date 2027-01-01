import { Router } from 'express';
import {
  getProducts,
  getProductSuggestions,
  getProductBySlug,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  bulkDeleteProducts,
  bulkUpdateProductStatus,
  getTrashedProducts,
  restoreProducts,
  deleteTrashedProduct,
  toggleBestSeller,
  toggleOutOfStock,
  incrementProductViewCount,
  getProductViewCount,
  getProductViewStats,
} from '../controllers/productController.js';
import { authenticate, authorizeRoles } from '../middlewares/authMiddleware.js';

const router = Router();

// Public routes for product viewing
router.get('/', getProducts);
router.get('/suggestions', getProductSuggestions);
router.get('/slug/:slug', getProductBySlug);
router.get('/trash', authenticate, authorizeRoles('admin', 'superadmin'), getTrashedProducts);
router.get('/view-stats', authenticate, authorizeRoles('admin', 'superadmin'), getProductViewStats);
router.post('/:id/increment-view', incrementProductViewCount);
router.get('/:id/view-count', getProductViewCount);
router.get('/:id', getProductById);

// Admin protected routes
router.post('/', authenticate, authorizeRoles('admin', 'superadmin'), createProduct);
router.put('/:id', authenticate, authorizeRoles('admin', 'superadmin'), updateProduct);
router.patch('/bulk-status', authenticate, authorizeRoles('admin', 'superadmin'), bulkUpdateProductStatus);
router.patch('/trash/restore', authenticate, authorizeRoles('admin', 'superadmin'), restoreProducts);
router.delete('/trash/:id', authenticate, authorizeRoles('admin', 'superadmin'), deleteTrashedProduct);
router.delete('/bulk',authenticate, authorizeRoles('admin', 'superadmin'), bulkDeleteProducts);
router.delete('/:id', authenticate, authorizeRoles('admin', 'superadmin'), deleteProduct);
router.patch('/:id/toggle-bestseller', authenticate, authorizeRoles('admin', 'superadmin'), toggleBestSeller);
router.patch('/:id/toggle-outofstock', authenticate, authorizeRoles('admin', 'superadmin'), toggleOutOfStock);

export default router;
