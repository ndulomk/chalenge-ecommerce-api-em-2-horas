import { FastifyRequest } from "fastify";
import { TCreateUsuarioInput, TUpdateUsuarioInput } from "../schemas/user.schema.js";
import { TUsuarioQueryRequest, UsuarioService } from "../types/user.types.js";
import { Ok } from "@/utils/result.js";
import { handler } from "@/utils/handler.js";

export const createUsuarioController = (service: UsuarioService) => ({
  create: handler(async (request: FastifyRequest<{ Body: TCreateUsuarioInput }>, reply) => {
    const result = await service.create(request.body);

    if (result.success) {
      reply.code(201);
      return Ok({
        status: "success",
        message: "Usuário criado com sucesso",
        data: { id: result.value },
      });
    }
    return result;
  }),

  findById: handler(async (request: FastifyRequest<{ Params: { id: string } }>) => {
    const result = await service.findById(request.params.id);

    if (result.success) {
      return Ok({
        status: "success",
        data: result.value,
      });
    }
    return result;
  }),

  getAll: handler(async (request: FastifyRequest<{ Querystring: TUsuarioQueryRequest }>) => {
    const result = await service.getAll(request.query);

    if (result.success) {
      return Ok({
        status: "success",
        ...result.value,
      });
    }
    return result;
  }),

  update: handler(async (request: FastifyRequest<{ Params: { id: string }; Body: TUpdateUsuarioInput }>, reply) => {
    const result = await service.update(request.params.id, request.body);

    if (result.success) {
      reply.code(200);
      return Ok({
        status: "success",
        message: "Usuário atualizado com sucesso",
        data: result.value,
      });
    }
    return result;
  }),

  delete: handler(async (request: FastifyRequest<{ Params: { id: string } }>, reply) => {
    const result = await service.delete(request.params.id);

    if (result.success) {
      reply.code(204).send();
    }
    return result;
  }),
});