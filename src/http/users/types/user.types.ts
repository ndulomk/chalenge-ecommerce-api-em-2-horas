import { AppError, Result } from "@/utils/result.js";
import { TCreateUsuarioInput, TUpdateUsuarioInput } from "../schemas/user.schema.js";
import { IFAResponseService, TQueryRequest } from "@/types/query.types.js";

export enum StatusUsuario {
  Ativo = "ativo",
  Inativo = "inativo",
  Suspenso = "suspenso",
}

export type TUsuarioDbRow = {
  id: string;
  username: string;
  email: string;
  password: string;
  nome: string;
  avatar_url: string | null;
  tipo: string; 
  role: string | null; 
  created_at: string;
  updated_at: string;
};

export type TUsuarioResponse = {
  id: string;
  username: string;
  email: string;
  nome: string;
  avatarUrl: string | null;
  tipo: string;
  role: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type TUsuarioQueryRequest = TQueryRequest & {
  email?: string;
  status?: string;
  role?: string;
  verificado?: boolean;
};

export type UsuarioRepository = {
  create: (data: TCreateUsuarioInput) => Promise<string>;
  findById: (id: string) => Promise<TUsuarioResponse | null>;
  findByEmail: (email: string) => Promise<TUsuarioResponse | null>;
  findByEmailWithPassword: (email: string)=> Promise<TUsuarioDbRow & { password: string } | null>;
  updateLastLogin: (id: string)=> Promise<void>;
  findByUsername: (username: string) => Promise<TUsuarioResponse | null>;
  getAll: (params: TUsuarioQueryRequest) => Promise<{ data: TUsuarioResponse[]; total: number }>;
  update: (params: { id: string; data: TUpdateUsuarioInput }) => Promise<TUsuarioResponse | null>;
  delete: (id: string) => Promise<void>;
};

export type UsuarioService = {
  create: (data: TCreateUsuarioInput) => Promise<Result<string, AppError>>;
  findById: (id: string) => Promise<Result<TUsuarioResponse, AppError>>;
  getAll: (query: TUsuarioQueryRequest) => Promise<Result<IFAResponseService<TUsuarioResponse>, AppError>>;
  update: (id: string, data: TUpdateUsuarioInput) => Promise<Result<TUsuarioResponse, AppError>>;
  delete: (id: string) => Promise<Result<void, AppError>>;
};