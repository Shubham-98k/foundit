import express from 'express';
import {
  createClaim,
  getClaimsByItem,
  getMyClaims,
  updateClaimStatus,
} from '../controllers/claimController.js';
import { protect } from '../middlewares/authMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import { claimCreateSchema, claimUpdateSchema } from '../validators/claimValidator.js';

const router = express.Router();

router.use(protect); // All claim endpoints are private

router.post('/', validate(claimCreateSchema), createClaim);
router.get('/item/:itemId', getClaimsByItem);
router.get('/me', getMyClaims);
router.put('/:id', validate(claimUpdateSchema), updateClaimStatus);

export default router;
