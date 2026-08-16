import { Router } from 'express';
import { eventController } from '../controllers/event.controller';
import { validate } from '../middlewares/validate';
import { createEventSchema, updateEventSchema, paginationSchema } from '../utils/validators';
import { authenticate, isCreator } from '../middlewares/auth';

const router = Router();

// Public
router.get('/', validate(paginationSchema, 'query'), eventController.list.bind(eventController));
router.get('/slug/:slug', eventController.getBySlug.bind(eventController));
router.get('/:id', eventController.getOne.bind(eventController));

// Creator only
router.post('/', authenticate, isCreator, validate(createEventSchema), eventController.create.bind(eventController));
router.get('/me/list', authenticate, isCreator, validate(paginationSchema, 'query'), eventController.myEvents.bind(eventController));
router.patch('/:id', authenticate, isCreator, validate(updateEventSchema), eventController.update.bind(eventController));
router.delete('/:id', authenticate, isCreator, eventController.delete.bind(eventController));
router.get('/:id/applicants', authenticate, isCreator, validate(paginationSchema, 'query'), eventController.applicants.bind(eventController));

export default router;
