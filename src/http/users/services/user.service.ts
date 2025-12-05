import { TCreateUsuarioInput, TUpdateUsuarioInput, createUsuarioSchema, updateUsuarioSchema } from "../schemas/user.schema.js";
import { UsuarioRepository, TUsuarioResponse, TUsuarioQueryRequest, UsuarioService } from "../types/user.types.js";
import { IFAResponseService } from "@/types/query.types.js";
import { Result, Ok, Err, AppError, ErrorFactory } from "@/utils/result.js";
import { formatZodError } from "@/utils/formatZodError.js";
import { validatePaginationParamsRP } from "@/utils/validatePaginationParams.js";

const COMPONENT = "UsuarioService";

type UsuarioServiceDeps = {
  repository: UsuarioRepository;
};

export const createUsuarioService = (deps: UsuarioServiceDeps): UsuarioService => {
  const { repository } = deps;

  const service: UsuarioService = {
    create: async (data: TCreateUsuarioInput): Promise<Result<string, AppError>> => {
      const validation = createUsuarioSchema.safeParse(data);
      if (!validation.success) {
        return Err(ErrorFactory.validation(formatZodError(validation.error), [], COMPONENT));
      }

      const { email, username } = validation.data;

      const existingEmail = await repository.findByEmail(email);
      if (existingEmail) {
        return Err(ErrorFactory.conflict("Email já está em uso", "email", email, COMPONENT));
      }

      const existingUsername = await repository.findByUsername(username);
      if (existingUsername) {
        return Err(ErrorFactory.conflict("Username já está em uso", "username", username, COMPONENT));
      }

      const id = await repository.create(validation.data);;

      return Ok(id);
    },

    findById: async (id: string): Promise<Result<TUsuarioResponse, AppError>> => {
      if (!id) return Err(ErrorFactory.validation("ID é obrigatório", COMPONENT));

      const item = await repository.findById(id);

      if (!item) {
        return Err(ErrorFactory.notFound("Usuário não encontrado", "usuario", id, COMPONENT));
      }
      return Ok(item);
    },

    getAll: async (query: TUsuarioQueryRequest): Promise<Result<IFAResponseService<TUsuarioResponse>, AppError>> => {
      const page = query.page ? Number(query.page) : 1;
      const limit = query.limit ? Number(query.limit) : 10;
      validatePaginationParamsRP(page, limit);

        const { data, total } = await repository.getAll(query);
        const result = {
          data,
          pagination: {
            page,
            limit,
            totalPages: Math.ceil(total / limit),
            total,
          },
        };

      return Ok(result);
    },

    update: async (id: string, data: TUpdateUsuarioInput): Promise<Result<TUsuarioResponse, AppError>> => {
      const validation = updateUsuarioSchema.safeParse(data);
      if (!validation.success) {
        return Err(ErrorFactory.validation(formatZodError(validation.error), [], COMPONENT));
      }

      const existingResult = await service.findById(id);
      if (!existingResult.success) return existingResult;

      if (data.email && data.email !== existingResult.value.email) {
        const conflict = await repository.findByEmail(data.email);
        if (conflict) {
          return Err(ErrorFactory.conflict("Email já está em uso", "email", data.email, COMPONENT));
        }
      }

      if (data.username && data.username !== existingResult.value.username) {
        const conflict = await repository.findByUsername(data.username);
        if (conflict) {
          return Err(ErrorFactory.conflict("Username já está em uso", "username", data.username, COMPONENT));
        }
      }

      const updated = await repository.update({ id, data: validation.data });
      if (!updated) {
        return Err(ErrorFactory.notFound("Usuário não encontrado para atualização", "usuario", id, COMPONENT));
      }

      return Ok(updated);
    },

    delete: async (id: string): Promise<Result<void, AppError>> => {
      const existingResult = await service.findById(id);
      if (!existingResult.success) return existingResult;

      await repository.delete(id);

      return Ok(undefined);
    },
  };

  return service;
};