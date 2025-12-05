import { FastifyReply, FastifyRequest } from 'fastify';
import jwt from 'jsonwebtoken';
import {
  Result,
  Ok,
  Err,
  ErrorFactory,
  type UnauthorizedError,
  type NotFoundError
} from '@/utils/result.js';
import dotenv from "dotenv"
import { db } from '@/config/database.js';
import { logger } from '@/utils/logger.js';

dotenv.config()

interface DecodedToken {
  userId: string;
  email: string;
  username: string;
  roleId: string;
  iat?: number;
  exp?: number;
}

interface AuthenticatedUser {
  userId: string;
  email: string;
  username: string;
  roleId: string;
}


type UserRow = {
    id: string;
    email: string;
    username: string;
    role: string;
    tipo: string;
};

const getJwtSecret = (): string => {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new Error('JWT_SECRET não está definido nas variáveis de ambiente');
  }
  return jwtSecret;
};

export const authMiddlewareResult = async (
  request: FastifyRequest
): Promise<Result<AuthenticatedUser, UnauthorizedError | NotFoundError>> => {
  const authHeader = request.headers['authorization'];

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return Err(ErrorFactory.unauthorized('Token não fornecido', 'missing_token', 'AuthMiddleware'));
  }

  const token = authHeader.replace('Bearer ', '');
  
  let jwtSecret: string;
  try {
    jwtSecret = getJwtSecret();
  } catch (error) {
    logger.error(error)
    return Err(ErrorFactory.unauthorized('Configuração de servidor inválida'));
  }

  let decoded: DecodedToken;

  try {
    decoded = jwt.verify(token, jwtSecret) as unknown as DecodedToken;
  } catch (error) {
    logger.error(error)
    return Err(ErrorFactory.unauthorized('Token inválido ou expirado', 'invalid_token', 'AuthMiddleware'));
  }

  const userQuery = `SELECT id, email, username, role, tipo FROM usuarios WHERE id = ?`;
  const userResult = await db.query<UserRow>(userQuery, [decoded.userId]);
  const user = userResult.rows[0];

  if (!user) {
    return Err(ErrorFactory.notFound('Usuário não encontrado', 'User', decoded.userId, 'AuthMiddleware'));
  }

  const authenticatedUser: AuthenticatedUser = {
    username: user.username || decoded.username,
    userId: user.id,
    email: user.email,
    roleId: user.role || "", 
  };

  request.user = authenticatedUser;

  return Ok(authenticatedUser);
};

export async function authResultHook(request: FastifyRequest, reply: FastifyReply) {
  const result = await authMiddlewareResult(request);

  if (!result.success) {
    const error = result.error;
    reply.status(error.statusCode || 401).send({
      error: {
        message: error.message,
        statusCode: error.statusCode,
        code: error.statusCode,
        component: error.component,
        timestamp: new Date().toISOString(),
      },
    });
    return reply; 
  }
  request.user = result.value;
}