export enum StatusUsuario {
  Ativo = 'ativo',
  Inativo = 'inativo',
  Suspenso = 'suspenso',
}

export interface Role {
  id: string;
  nome: string;
  descricao?: string;
  permissions?: Record<string, string[]>;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Usuario {
  id: string;
  username: string;
  email: string;
  telefone?: string;
  password: string;
  nome?: string;
  sobrenome?: string;
  avatar_url?: string;
  tipo: string;
  status: StatusUsuario;
  verificado: boolean;
  role_id?: string;
  ultimo_login_em?: string;
  deleted_at?: string;
  created_at: string;
  updated_at: string;
}

export interface SessaoUsuario {
  id: string;
  user_id: string;
  token: string;
  ip_address?: string;
  user_agent?: string;
  device_info?: Record<string, unknown>;
  expires_at: string;
  ultima_atividade_em?: string;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  user_id?: string;
  session_id?: string;
  activity_type: string;
  entity_type: string;
  entity_id?: string;
  description: string;
  ip_address?: string;
  user_agent?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}