import { FastifyInstance, FastifyPluginAsync } from "fastify";
import { authResultHook } from "@/middleware/auth.middleware.js";
import { createAuthService } from "../services/auth.service.js";
import { createAuthController } from "../controllers/auth.controller.js";
import { createUsuarioRepository } from "../repositories/user.repository.js";
export const AuthRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  const UsuarioRepository = createUsuarioRepository()
  const authService = createAuthService({
    usuarioRepository: UsuarioRepository
  });

  const authController = createAuthController(authService);

  fastify.post("/register", authController.register);
  fastify.post("/login", authController.login);

  fastify.register(async (authRoutes) => {
    authRoutes.addHook("preHandler", authResultHook);

    authRoutes.get("/me", {
      handler: authController.me,
    });

  });
};