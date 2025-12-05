import { z } from "zod";
import { FastifyRequest, FastifyInstance, FastifyPluginAsync } from "fastify";
import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { db } from "@/config/database.js"; 
import { Ok, Err, ErrorFactory } from "@/utils/result.js";
import { handler } from "@/utils/handler.js";
import { formatZodError } from "@/utils/formatZodError.js";

const COMPONENT = "UsuariosController";

enum UsuarioTipo {
  CLIENTE = 'cliente',
  ADMIN = 'admin',
  VENDEDOR = 'vendedor'
}

const createUsuarioSchema = z.object({
  username: z.string().min(3, "Username deve ter no mínimo 3 caracteres").optional(),
  email: z.string().email("E-mail inválido"),
  password: z.string().min(6, "Senha deve ter no mínimo 6 caracteres"),
  nome: z.string().optional(),
  avatar_url: z.string().url().optional().nullable(),
  tipo: z.string().default(UsuarioTipo.CLIENTE),
  role: z.string().optional()
});

const updateUsuarioSchema = z.object({
  username: z.string().min(3).optional(),
  email: z.string().email().optional(),
  password: z.string().min(6).optional(), 
  nome: z.string().optional(),
  avatar_url: z.string().url().optional().nullable(),
  tipo: z.string().optional(),
  role: z.string().optional()
}).partial();

type TCreateUsuarioInput = z.infer<typeof createUsuarioSchema>;
type TUpdateUsuarioInput = z.infer<typeof updateUsuarioSchema>;

type TUsuarioDbRow = {
  id: string;
  username: string | null;
  email: string;
  password: string; 
  nome: string | null;
  avatar_url: string | null;
  tipo: string;
  role: string | null;
  created_at: string;
  updated_at: string;
};

type TUsuarioResponse = {
  id: string;
  username: string | null;
  email: string;
  nome: string | null;
  avatarUrl: string | null;
  tipo: string;
  role: string | null;
  createdAt: string;
  updatedAt: string;
};

function mapRow(row: TUsuarioDbRow): TUsuarioResponse {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    nome: row.nome,
    avatarUrl: row.avatar_url,
    tipo: row.tipo,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

const createUsuariosController = () => ({

  create: handler(async (request: FastifyRequest<{ Body: TCreateUsuarioInput }>, reply) => {
    const validation = createUsuarioSchema.safeParse(request.body);
    if (!validation.success) {
      return Err(ErrorFactory.validation(formatZodError(validation.error), COMPONENT));
    }
    const data = validation.data;
    const newId = randomUUID();

    const hashedPassword = await bcrypt.hash(data.password, 10);
    const sql = `
      INSERT INTO usuarios (
        id, username, email, password, nome, avatar_url, tipo, role, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING *
    `;
    
    try {
      const result = await db.query<TUsuarioDbRow>(sql, [
        newId,
        data.username || null,
        data.email,
        hashedPassword,
        data.nome || null,
        data.avatar_url || null,
        data.tipo,
        data.role || null
      ]);
      
      const row = result.rows[0];
      if (!row) {
        return Err(ErrorFactory.internalError("Falha ao criar usuário", "Database", "INSERT", COMPONENT));
      }

      reply.code(201);
      return Ok(mapRow(row));
    } catch (error: any) {
      if (error.code === 'SQLITE_CONSTRAINT' && error.message.includes('email')) {
         return Err(ErrorFactory.conflict("E-mail já cadastrado", "email", data.email, COMPONENT));
      }
      throw error;
    }
  }),

  getAll: handler(async (request: FastifyRequest<{ Querystring: { page?: number, limit?: number, tipo?: string } }>) => {
    const page = Number(request.query.page) || 1;
    const limit = Number(request.query.limit) || 10;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: any[] = [];

    if (request.query.tipo) {
      conditions.push("tipo = ?");
      params.push(request.query.tipo);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const dataSql = `
      SELECT * FROM usuarios 
      ${whereClause}
      ORDER BY created_at DESC 
      LIMIT ? OFFSET ?
    `;
    
    const countSql = `SELECT COUNT(*) as total FROM usuarios ${whereClause}`;

    const [dataRes, countRes] = await Promise.all([
      db.query<TUsuarioDbRow>(dataSql, [...params, limit, offset]),
      db.query<{total: number}>(countSql, params)
    ]);

    const total = countRes.rows[0]?.total ?? 0;

    return Ok({
      data: dataRes.rows.map(mapRow),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    });
  }),

  findById: handler(async (request: FastifyRequest<{ Params: { id: string } }>) => {
    const sql = `SELECT * FROM usuarios WHERE id = ?`;
    const result = await db.query<TUsuarioDbRow>(sql, [request.params.id]);

    const row = result.rows[0];
    if (!row) {
      return Err(ErrorFactory.notFound("Usuário não encontrado", "usuario", request.params.id, COMPONENT));
    }
    return Ok(mapRow(row));
  }),

  update: handler(async (request: FastifyRequest<{ Params: { id: string }, Body: TUpdateUsuarioInput }>, reply) => {
    const { id } = request.params;
    
    const validation = updateUsuarioSchema.safeParse(request.body);
    if (!validation.success) {
      return Err(ErrorFactory.validation(formatZodError(validation.error), COMPONENT));
    }
    const data = validation.data;

    const check = await db.query<TUsuarioDbRow>(`SELECT * FROM usuarios WHERE id = ?`, [id]);
    const existingRow = check.rows[0];
    if (!existingRow) return Err(ErrorFactory.notFound("Usuário não encontrado", "usuario", id, COMPONENT));

    const fields: string[] = [];
    const values: any[] = [];
    
    if (data.username !== undefined) { fields.push("username = ?"); values.push(data.username); }
    if (data.email !== undefined) { fields.push("email = ?"); values.push(data.email); }
    if (data.nome !== undefined) { fields.push("nome = ?"); values.push(data.nome); }
    if (data.avatar_url !== undefined) { fields.push("avatar_url = ?"); values.push(data.avatar_url); }
    if (data.tipo !== undefined) { fields.push("tipo = ?"); values.push(data.tipo); }
    if (data.role !== undefined) { fields.push("role = ?"); values.push(data.role); }
    
    if (data.password !== undefined) {
      const hashedPassword = await bcrypt.hash(data.password, 10);
      fields.push("password = ?");
      values.push(hashedPassword);
    }

    if (fields.length === 0) return Ok(mapRow(existingRow));

    fields.push("updated_at = CURRENT_TIMESTAMP");
    values.push(id);

    const sql = `UPDATE usuarios SET ${fields.join(", ")} WHERE id = ? RETURNING *`;
    
    try {
      const result = await db.query<TUsuarioDbRow>(sql, values);
      const row = result.rows[0];
      if (!row) return Err(ErrorFactory.internalError("Erro ao atualizar", "Database", "UPDATE", COMPONENT));
      
      return Ok(mapRow(row));
    } catch (error: any) {
      if (error.code === 'SQLITE_CONSTRAINT' && error.message.includes('email')) {
         return Err(ErrorFactory.conflict("E-mail já cadastrado", "email", data.email, COMPONENT));
      }
      throw error;
    }
  }),

  delete: handler(async (request: FastifyRequest<{ Params: { id: string } }>, reply) => {
    const check = await db.query(`SELECT id FROM usuarios WHERE id = ?`, [request.params.id]);
    if (check.rowCount === 0) return Err(ErrorFactory.notFound("Usuário não encontrado", "usuario", request.params.id, COMPONENT));

    await db.query(`DELETE FROM usuarios WHERE id = ?`, [request.params.id]);
    
    reply.code(204);
    return Ok(undefined);
  })
});

export const UsuariosRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const controller = createUsuariosController();

  app.post('/', controller.create);
  app.get('/', controller.getAll);
  app.get('/:id', controller.findById);
  app.put('/:id', controller.update);
  app.delete('/:id', controller.delete);
};