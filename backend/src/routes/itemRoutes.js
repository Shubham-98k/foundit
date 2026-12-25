import express from 'express';
import {
  createItem,
  getItems,
  getItemById,
  getMyItems,
  updateItem,
  deleteItem,
  getItemStats,
} from '../controllers/itemController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { upload } from '../middlewares/uploadMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import { itemCreateSchema, itemUpdateSchema } from '../validators/itemValidator.js';

const router = express.Router();

// Public routes
router.get('/', getItems);
router.get('/stats', getItemStats);
router.get('/:id', getItemById);

// Private routes
router.post(
  '/',
  protect,
  upload.single('image'),
  validate(itemCreateSchema),
  createItem
);

router.get('/user/me', protect, getMyItems);

router.put(
  '/:id',
  protect,
  upload.single('image'),
  validate(itemUpdateSchema),
  updateItem
);

router.delete('/:id', protect, deleteItem);

export default router;
