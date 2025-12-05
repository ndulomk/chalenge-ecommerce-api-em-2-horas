import { FastifyRequest } from "fastify";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { Result, Ok, Err, AppError, ErrorFactory } from "@/utils/result.js";
import { formatZodError } from "@/utils/formatZodError.js";
import { AuthService as IAuthService, TLoginResponse, TProfileResponse, TRegisterResponse } from "../types/auth.types.js";
import { TUsuarioResponse, UsuarioRepository } from "../types/user.types.js";

import { createUsuarioSchema, TCreateUsuarioInput } from "../schemas/user.schema.js";

const COMPONENT = "AuthService";

type AuthServiceDeps = {
  usuarioRepository: UsuarioRepository;
};

export const createAuthService = (deps: AuthServiceDeps): IAuthService => {
  const { usuarioRepository } = deps;

  const generateToken = (user: TUsuarioResponse): string => {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error("JWT_SECRET não configurado");
    return jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      secret,
      { expiresIn: "1d" }
    );
  };

  const service: IAuthService = {
    register: async (data: TCreateUsuarioInput, request: FastifyRequest): Promise<Result<TRegisterResponse, AppError>> => {
      const validation = createUsuarioSchema.safeParse(data);
      if (!validation.success) {
        return Err(ErrorFactory.validation(formatZodError(validation.error), [], COMPONENT));
      }

      const { email, username } = validation.data;
      const existingEmail = await usuarioRepository.findByEmail(email);
      if (existingEmail) {
        return Err(ErrorFactory.conflict("Email já está em uso", "email", email, COMPONENT));
      }

      const existingUsername = await usuarioRepository.findByUsername(username);
      if (existingUsername) {
        return Err(ErrorFactory.conflict("Username já está em uso", "username", username, COMPONENT));
      }

      const hashed = await bcrypt.hash(validation.data.password, 12);
      
      const userId = await usuarioRepository.create({ ...validation.data, password: hashed});
      const user = await usuarioRepository.findById(userId);
      
      if (!user) return Err(ErrorFactory.internalError("Falha ao criar usuário", COMPONENT));
      
      const token = generateToken(user);

      return Ok({ user, token });
    },

    login: async (email: string, password: string, request: FastifyRequest): Promise<Result<TLoginResponse, AppError>> => {
      if (!email || !password) {
        return Err(ErrorFactory.validation("Email e senha obrigatórios", [], COMPONENT));
      }

      const userWithHash = await usuarioRepository.findByEmailWithPassword(email);
      if (!userWithHash || !userWithHash.password) {
        return Err(ErrorFactory.unauthorized("Credenciais inválidas", "invalid_credentials", COMPONENT));
      }

      const valid = await bcrypt.compare(password, userWithHash.password);

      if (!valid) {
        return Err(ErrorFactory.unauthorized("Senha incorreta", "invalid_credentials", COMPONENT));
      }

      await usuarioRepository.updateLastLogin(userWithHash.id);
      const user = await usuarioRepository.findById(userWithHash.id);
      if (!user) return Err(ErrorFactory.internalError("Usuário não encontrado após login", COMPONENT));

      const token = generateToken(user);

      return Ok({ user, token });
    },

    getProfile: async (userId: string): Promise<Result<TProfileResponse, AppError>> => {
      const user = await usuarioRepository.findById(userId);
      if (!user) {
        return Err(ErrorFactory.notFound("Usuário não encontrado", "usuario", userId, COMPONENT));
      }
      return Ok({ user });
    },
  };

  return service;
};