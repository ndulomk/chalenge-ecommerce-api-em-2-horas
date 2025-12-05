import { FastifyInstance, FastifyPluginAsync } from "fastify";
import { authResultHook } from "@/middleware/auth.middleware.js";
import { rbacMiddlewareResult } from "@/middleware/rbac.middleware.js";
import db from "@/config/database.js";
import { CacheService } from "@/config/cache.js";
import { createUsuarioRepository } from "../repositories/user.repository.js";
import { createUsuarioService } from "../services/user.service.js";
import { createUsuarioController } from "../controllers/user.controller.js";

export const UsuariosRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.addHook("preHandler", authResultHook);

  const usuarioRepository = createUsuarioRepository(db);
  const usuarioService = createUsuarioService({
    repository: usuarioRepository,
    cache: CacheService,
  }); 
  const usuarioController = createUsuarioController(usuarioService);

  fastify.post("/", {
    preHandler: [rbacMiddlewareResult(["usuario:create"])],
    handler: usuarioController.create,
  });

  fastify.get("/", {
    preHandler: [rbacMiddlewareResult(["usuario:read"])],
    handler: usuarioController.getAll,
  });

  fastify.get("/:id", {
    preHandler: [rbacMiddlewareResult(["usuario:read"])],
    handler: usuarioController.findById,
  });

  fastify.put("/:id", {
    preHandler: [rbacMiddlewareResult(["usuario:update"])],
    handler: usuarioController.update,
  });

  fastify.delete("/:id", {
    preHandler: [rbacMiddlewareResult(["usuario:delete"])],
    handler: usuarioController.delete,
  });
};