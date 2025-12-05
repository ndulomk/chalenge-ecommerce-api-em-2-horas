import { FastifyRequest } from "fastify";
import { TLoginInput, AuthService } from "../types/auth.types.js";
import { handler } from "@/utils/handler.js";
import { Ok, Err, ErrorFactory } from "@/utils/result.js";
import { TCreateUsuarioInput } from "../schemas/user.schema.js";

export const createAuthController = (service: AuthService) => ({
  register: handler(async (req: FastifyRequest<{ Body: TCreateUsuarioInput }>) => {
    const result = await service.register(req.body, req);
    if (result.success) {
      return Ok({
        status: "success",
        message: "Conta criada com sucesso",
        data: { access_token: result.value.token, user: result.value.user },
      });
    }
    return result;
  }),

  login: handler(async (req: FastifyRequest<{ Body: TLoginInput }>) => {
    const { email, password } = req.body;
    const result = await service.login(email, password, req);
    if (result.success) {
      return Ok({
        status: "success",
        message: "Login realizado com sucesso",
        data: { access_token: result.value.token, user: result.value.user },
      });
    }
    return result;
  }),

  me: handler(async (req: FastifyRequest) => {
    const userId = req.user?.userId;
    if (!userId) {
      return Err(ErrorFactory.unauthorized("Não autenticado", "expired_token", "AuthController"));
    }

    const result = await service.getProfile(userId);
    if (result.success) {
      return Ok({ status: "success", data: result.value.user });
    }
    return result;
  }),
});