import 'dotenv/config';
import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import fastifyWebsocket from '@fastify/websocket';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

import { env } from '@/config/env.js';
import { logger } from './utils/logger.js';
import { dbLifecycle } from './config/database-lifecycle.js';
import { httpLoggingHook, errorLoggingHook } from './middleware/logging.js';
import { CarrinhoRoutes } from './http/carrinho.controller.js';
import { ProdutosRoutes } from './http/produtos.controller.js';
import { PedidosRoutes } from './http/pedido.controller.js';
import { CategoriasRoutes } from './http/categories.controller.js';
import healthRoutes from './http/users/routes/health.js';
import { AuthRoutes } from './http/users/routes/auth.routes.js';
import { UsuariosRoutes } from './http/usuarios.controller.js';

const PORT = env.PORT;
const HOST = env.HOST;
const API_PREFIX = '/api/v1';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const server = Fastify({
  logger: env.NODE_ENV === 'development'
    ? {
        transport: {
          target: 'pino-pretty',
          options: { 
            colorize: true, 
            translateTime: 'HH:MM:ss Z', 
            ignore: 'pid,hostname' 
          },
        },
        level: env.LOG_LEVEL,
      }
    : {
        level: env.LOG_LEVEL,
      },
});

async function setupPlugins(app: FastifyInstance): Promise<void> {

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "https://cdn.jsdelivr.net"],
      },
    },
  });

  await app.register(cors, {
    origin: "*",
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    credentials: true,
  });

  await app.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
    errorResponseBuilder: () => ({
      error: {
        message: 'Too many requests, please try again later.',
        statusCode: 429,
      },
    }),
  });

  await app.register(multipart, {
    limits: {
      fileSize: 30 * 1024 * 1024,
      files: 5,
    },
  });

  const uploadsPath = path.resolve(__dirname, '..', 'uploads');
  if (!fs.existsSync(uploadsPath)) {
    fs.mkdirSync(uploadsPath, { recursive: true });
    logger.info(`Upload directory created at: ${uploadsPath}`);
  }

  await app.register(fastifyStatic, {
    root: uploadsPath,
    prefix: '/uploads/',
  });

  await app.register(fastifyWebsocket);
}

async function setupHooks(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', httpLoggingHook);
  app.setErrorHandler(errorLoggingHook);
}

async function setupRoutes(app: FastifyInstance): Promise<void> {
  await app.register(healthRoutes, { prefix: `${API_PREFIX}/health` });
  await app.register(AuthRoutes, { prefix: `${API_PREFIX}/auth` });
  await app.register(UsuariosRoutes, { prefix: `${API_PREFIX}/users` });
  await app.register(CarrinhoRoutes, { prefix: `${API_PREFIX}/carrinho` })
  await app.register(ProdutosRoutes, { prefix: `${API_PREFIX}/produtos` })
  await app.register(PedidosRoutes, { prefix: `${API_PREFIX}/pedidos` })
  await app.register(CategoriasRoutes, { prefix: `${API_PREFIX}/categorias` })

  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send({
      error: {
        message: 'Route not found',
        statusCode: 404,
        path: request.url,
        method: request.method,
      },
    });
  });
}

async function buildServer(): Promise<FastifyInstance> {
  await setupPlugins(server);
  await setupHooks(server);
  await setupRoutes(server);

  return server;
}

async function start(): Promise<void> {
  try {
    logger.info('Starting application...');

    await dbLifecycle.initialize();

    const app = await buildServer();

    await app.listen({ port: PORT, host: HOST });

    logger.info(`Server listening on http://${HOST}:${PORT}`);
    logger.info(`Environment: ${env.NODE_ENV}`);
    logger.info(`Database status: ${dbLifecycle.getConnectionStatus() ? 'Connected' : 'Disconnected'}`);
  } catch (error) {
    logger.error('Error starting application:', error);
    await shutdown('ERROR');
    process.exit(1);
  }
}

async function shutdown(signal: string): Promise<void> {
  logger.info(`${signal} received, shutting down gracefully...`);

  try {
    await server.close();
    logger.info('Server closed successfully');

    await dbLifecycle.shutdown();

    logger.info('Application shutdown complete');
    process.exit(0);
  } catch (error) {
    logger.error('Error during shutdown:', error);
    process.exit(1);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  shutdown('UNCAUGHT_EXCEPTION');
});

start();

export { buildServer };