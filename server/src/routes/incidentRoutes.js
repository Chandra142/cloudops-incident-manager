import { Router } from 'express';
import {
  assign,
  changeStatus,
  create,
  getActivity,
  getComments,
  getOne,
  list,
  postComment,
  remove,
  update,
} from '../controllers/incidentController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  assignIncidentSchema,
  createCommentSchema,
  createIncidentSchema,
  incidentIdParamSchema,
  listIncidentsQuerySchema,
  updateIncidentSchema,
  updateIncidentStatusSchema,
} from '../validators/incidentValidators.js';

const router = Router();

router.use(authenticate);

router.get('/', validate({ query: listIncidentsQuerySchema }), list);
router.post('/', validate({ body: createIncidentSchema }), create);
router.get('/:id', validate({ params: incidentIdParamSchema }), getOne);
router.patch(
  '/:id',
  validate({ params: incidentIdParamSchema, body: updateIncidentSchema }),
  update
);
router.delete(
  '/:id',
  authorizeRoles(ROLES.ADMIN),
  validate({ params: incidentIdParamSchema }),
  remove
);
router.patch(
  '/:id/status',
  validate({ params: incidentIdParamSchema, body: updateIncidentStatusSchema }),
  changeStatus
);
router.patch(
  '/:id/assign',
  authorizeRoles(ROLES.ADMIN),
  validate({ params: incidentIdParamSchema, body: assignIncidentSchema }),
  assign
);
router.get('/:id/activity', validate({ params: incidentIdParamSchema }), getActivity);
router.get('/:id/comments', validate({ params: incidentIdParamSchema }), getComments);
router.post(
  '/:id/comments',
  validate({ params: incidentIdParamSchema, body: createCommentSchema }),
  postComment
);

export default router;
