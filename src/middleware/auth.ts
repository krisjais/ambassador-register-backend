import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AdminRole, AdminUser } from '../models/AdminUser';
import { AppError } from '../utils/errors';

export interface AuthenticatedAdmin {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
}

declare global {
  namespace Express {
    interface Request {
      admin?: AuthenticatedAdmin;
    }
  }
}

interface JwtPayloadShape {
  sub: string;
  email: string;
  role: AdminRole;
}

export async function requireAdminAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    let token = '';
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else if (req.cookies && typeof req.cookies.admin_token === 'string') {
      token = req.cookies.admin_token;
    }

    if (!token) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }

    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayloadShape;
    const admin = await AdminUser.findById(decoded.sub).select('name email role isActive');

    if (!admin || !admin.isActive) {
      throw new AppError(401, 'Admin account is inactive or no longer exists', 'UNAUTHORIZED');
    }

    req.admin = {
      id: String(admin._id),
      email: admin.email,
      name: admin.name,
      role: admin.role,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(allowedRoles: AdminRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.admin) {
      next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
      return;
    }

    if (!allowedRoles.includes(req.admin.role)) {
      next(
        new AppError(
          403,
          'You do not have permission to perform this action',
          'FORBIDDEN'
        )
      );
      return;
    }

    next();
  };
}
