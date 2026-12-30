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
import { authenticate, authorizeRoles, optionalAuthenticate } from '../middlewares/authMiddleware.js';

const router = Router();
const admins = [authenticate, authorizeRoles('admin', 'superadmin')] as const;

router.get('/', getPublishedPosts);
router.get('/manage', ...admins, getAllPosts);
router.get('/manage/:id', ...admins, getPostById);
router.get('/slug/:slug', optionalAuthenticate, getPostBySlug);
router.post('/', ...admins, createPost);
router.put('/:id', ...admins, updatePost);
router.delete('/:id', ...admins, deletePost);

export default router;
