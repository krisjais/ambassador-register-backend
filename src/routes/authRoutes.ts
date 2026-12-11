import bcrypt from 'bcryptjs';
import { Router } from 'express';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { requireAdminAuth } from '../middleware/auth';
import { authLoginLimiter } from '../middleware/rateLimiters';
import { AdminUser } from '../models/AdminUser';
import { recordAuditLog } from '../services/auditService';
import { AppError } from '../utils/errors';
import { adminLoginSchema } from '../validators/schemas';

const router = Router();

router.post('/login', authLoginLimiter, async (req, res, next) => {
  try {
    const { email, password } = adminLoginSchema.parse(req.body);
    const admin = await AdminUser.findOne({ email: email.toLowerCase() });

    if (!admin || !admin.isActive) {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const passwordMatches = await bcrypt.compare(password, admin.passwordHash);
    if (!passwordMatches) {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    admin.lastLoginAt = new Date();
    await admin.save();

    const signOptions: SignOptions = {
      expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    };

    const token = jwt.sign(
      {
        sub: String(admin._id),
        email: admin.email,
        role: admin.role,
      },
      env.JWT_SECRET,
      signOptions
    );

    res.cookie('admin_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      maxAge: 8 * 60 * 60 * 1000,
    });

    await recordAuditLog({
      req,
      actorId: admin._id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: 'ADMIN_LOGIN',
      targetType: 'AdminUser',
      targetId: String(admin._id),
    });

    res.json({
      success: true,
      data: {
        token,
        admin: {
          id: String(admin._id),
          name: admin.name,
          email: admin.email,
          role: admin.role,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', requireAdminAuth, async (req, res) => {
  if (req.admin) {
    await recordAuditLog({
      req,
      actorId: req.admin.id,
      actorEmail: req.admin.email,
      actorRole: req.admin.role,
      action: 'ADMIN_LOGOUT',
      targetType: 'AdminUser',
      targetId: req.admin.id,
    });
  }

  res.clearCookie('admin_token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
  });

  res.json({ success: true, data: { loggedOut: true } });
});

router.get('/me', requireAdminAuth, (req, res) => {
  res.json({
    success: true,
    data: {
      admin: req.admin,
    },
  });
});

export default router;
