import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, JwtPayload } from '../utils/jwt';
import { UnauthorizedError, ForbiddenError } from '../utils/errors';
import prisma from '../config/database';
import { cacheGet, cacheSet, buildCacheKey } from '../config/redis';

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload & { id: string };
    }
  }
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or invalid authorization header');
    }

    const token = header.split(' ')[1];
    const payload = verifyAccessToken(token);

    // Optional: cache user existence to avoid DB hit every time
    const cacheKey = buildCacheKey('user', payload.userId);
    let user = await cacheGet<{ id: string; email: string; role: string }>(cacheKey);

    if (!user) {
      const dbUser = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: { id: true, email: true, role: true },
      });
      if (!dbUser) {
        throw new UnauthorizedError('User no longer exists');
      }
      user = dbUser;
      await cacheSet(cacheKey, user, 600); // 10 min
    }

    req.user = {
      id: user.id,
      userId: user.id,
      email: user.email,
      role: user.role,
    };
    next();
  } catch (error) {
    next(error);
  }
}

export function authorize(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new UnauthorizedError());
    }
    if (roles.length && !roles.includes(req.user.role)) {
      return next(new ForbiddenError('You do not have permission to perform this action'));
    }
    next();
  };
}

export const isCreator = authorize('CREATOR', 'ADMIN');
export const isEventee = authorize('EVENTEE', 'CREATOR', 'ADMIN');
export const isAdmin = authorize('ADMIN');
