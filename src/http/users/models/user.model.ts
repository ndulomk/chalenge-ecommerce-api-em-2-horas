import { TUsuarioDbRow, TUsuarioResponse } from "../types/user.types.js";

export function MapUsuarioRow(row: TUsuarioDbRow): TUsuarioResponse {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    nome: row.nome,
    avatarUrl: row.avatar_url,
    tipo: row.tipo,
    role: row.role,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}