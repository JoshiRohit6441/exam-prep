import { Router, Response } from 'express';
import { asyncHandler } from '../../middleware/errorHandler';
import { validate } from '../../middleware/validate';
import { authenticate, AuthRequest } from '../../middleware/auth';
import { registerSchema, loginSchema } from './auth.validation';
import { registerUser, loginUser } from './auth.service';

const router = Router();

router.post(
  '/register',
  validate(registerSchema),
  asyncHandler(async (req, res: Response) => {
    const { name, email, password } = req.body;
    const { user, token } = await registerUser(name, email, password);
    res.status(201).json({
      success: true,
      data: { user, token },
    });
  })
);

router.post(
  '/login',
  validate(loginSchema),
  asyncHandler(async (req, res: Response) => {
    const { email, password } = req.body;
    const { user, token } = await loginUser(email, password);
    res.json({
      success: true,
      data: { user, token },
    });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.json({
      success: true,
      data: req.user,
    });
  })
);

export default router;
