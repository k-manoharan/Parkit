import { Router } from 'express';
import { AllocationController } from '../controllers/allocationController';
import { NavigationController } from '../controllers/navigationController';

const router = Router();

router.post('/', AllocationController.allocateSlot);
router.get('/:sessionId/navigation', NavigationController.getSessionNavigation);

export default router;
