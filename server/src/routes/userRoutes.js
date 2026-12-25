import { Router } from 'express';
import { getOne, list, updateMe } from '../controllers/userController.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateProfileSchema, userIdParamSchema } from '../validators/userValidators.js';

const router = Router();

router.use(authenticate);

router.get('/', list);
router.patch('/me', validate({ body: updateProfileSchema }), updateMe);
router.get('/:id', validate({ params: userIdParamSchema }), getOne);

export default router;
