import { TCreateUsuarioInput } from "../schemas/user.schema.js";
import { FastifyRequest } from "fastify";
import { AppError, Result } from "@/utils/result.js";
import { TUsuarioResponse } from "./user.types.js";

export type TLoginInput = {
  email: string;
  password: string;
};

export type TGoogleLoginInput = {
  idToken: string;
};

export type TRegisterResponse = {
  user: TUsuarioResponse;
  token: string;
};

export type TLoginResponse = {
  user: TUsuarioResponse;
  token: string;
};

export type TGoogleLoginResponse = {
  user: {
    id: string;
    email: string;
    nome: string;
    sobrenome: string | null;
    avatarUrl: string | null;
  };
  token: string;
};

export type TProfileResponse = {
  user: TUsuarioResponse;
};

export type AuthService = {
  register: (data: TCreateUsuarioInput, request: FastifyRequest) => Promise<Result<TRegisterResponse, AppError>>;
  login: (email: string, password: string, request: FastifyRequest) => Promise<Result<TLoginResponse, AppError>>;
  getProfile: (userId: string) => Promise<Result<TProfileResponse, AppError>>;
};