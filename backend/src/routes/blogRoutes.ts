import { Router } from 'express';
import {
  createPost,
  deletePost,
  getAllPosts,
  getPostById,
  getPostBySlug,
  getPublishedPosts,
  updatePost,
} from '../controllers/blogController.js';
import {
  createBlogCategory,
  deleteBlogCategory,
  getBlogCategories,
  renameBlogCategory,
} from '../controllers/blogCategoryController.js';
import { authenticate, authorizeRoles, optionalAuthenticate } from '../middlewares/authMiddleware.js';

const router = Router();
const admins = [authenticate, authorizeRoles('admin', 'superadmin')] as const;

router.get('/', getPublishedPosts);
router.get('/manage', ...admins, getAllPosts);
router.get('/manage/:id', ...admins, getPostById);
router.get('/categories', ...admins, getBlogCategories);
router.post('/categories', ...admins, createBlogCategory);
router.put('/categories/:id', ...admins, renameBlogCategory);
router.delete('/categories/:id', ...admins, deleteBlogCategory);
router.get('/slug/:slug', optionalAuthenticate, getPostBySlug);
router.post('/', ...admins, createPost);
router.put('/:id', ...admins, updatePost);
router.delete('/:id', ...admins, deletePost);

export default router;
