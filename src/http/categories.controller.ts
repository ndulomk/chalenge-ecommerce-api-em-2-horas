import { z } from "zod";
import { FastifyRequest, FastifyInstance, FastifyPluginAsync } from "fastify";
import { randomUUID } from "node:crypto";
import { db } from "@/config/database.js"; 
import { Ok, Err, ErrorFactory } from "@/utils/result.js";
import { handler } from "@/utils/handler.js";
import { formatZodError } from "@/utils/formatZodError.js";

const COMPONENT = "CategoriasController";

const createCategoriaSchema = z.object({
  nome: z.string().min(1, "Nome é obrigatório"),
  slug: z.string().regex(/^[a-z0-9-]+$/, "Slug deve conter apenas letras minúsculas, números e hífens").optional().nullable(),
  icone_url: z.string().url("URL do ícone inválida").optional().nullable(),
});

const updateCategoriaSchema = createCategoriaSchema.partial();

type TCreateCategoriaInput = z.infer<typeof createCategoriaSchema>;
type TUpdateCategoriaInput = z.infer<typeof updateCategoriaSchema>;

type TCategoriaDbRow = {
  id: string;
  nome: string;
  slug: string | null;
  icone_url: string | null;
  created_at: string;
};

type TCategoriaResponse = {
  id: string;
  nome: string;
  slug: string | null;
  iconeUrl: string | null;
  createdAt: string;
};

function mapRow(row: TCategoriaDbRow): TCategoriaResponse {
  return {
    id: row.id,
    nome: row.nome,
    slug: row.slug,
    iconeUrl: row.icone_url,
    createdAt: row.created_at
  };
}

const createCategoriasController = () => ({

  create: handler(async (request: FastifyRequest<{ Body: TCreateCategoriaInput }>, reply) => {
    const validation = createCategoriaSchema.safeParse(request.body);
    if (!validation.success) {
      return Err(ErrorFactory.validation(formatZodError(validation.error), COMPONENT));
    }
    const data = validation.data;
    const newId = randomUUID();

    const sql = `
      INSERT INTO categorias (
        id, nome, slug, icone_url, created_at
      )
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
      RETURNING *
    `;
    
    try {
      const result = await db.query<TCategoriaDbRow>(sql, [
        newId,
        data.nome,
        data.slug || null,
        data.icone_url || null
      ]);
      
      const row = result.rows[0];
      if (!row) {
        return Err(ErrorFactory.internalError("Falha ao criar categoria: nenhum dado retornado", "Database", "INSERT", COMPONENT));
      }

      reply.code(201);
      return Ok(mapRow(row));
    } catch (error: any) {
      if (error.code === 'SQLITE_CONSTRAINT') {
         return Err(ErrorFactory.conflict("Erro de restrição no banco de dados (possível duplicidade)", COMPONENT));
      }
      throw error;
    }
  }),

  getAll: handler(async (request: FastifyRequest<{ Querystring: { page?: number, limit?: number } }>) => {
    const page = Number(request.query.page) || 1;
    const limit = Number(request.query.limit) || 10;
    const offset = (page - 1) * limit;

    const dataSql = `
      SELECT * FROM categorias 
      ORDER BY created_at DESC 
      LIMIT ? OFFSET ?
    `;
    
    const countSql = `SELECT COUNT(*) as total FROM categorias`;

    const [dataRes, countRes] = await Promise.all([
      db.query<TCategoriaDbRow>(dataSql, [limit, offset]),
      db.query<{total: number}>(countSql)
    ]);

    const total = countRes.rows[0]?.total ?? 0;

    return Ok({
      status: "success",
      data: dataRes.rows.map(mapRow),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    });
  }),

  findById: handler(async (request: FastifyRequest<{ Params: { id: string } }>) => {
    const sql = `SELECT * FROM categorias WHERE id = ?`;
    const result = await db.query<TCategoriaDbRow>(sql, [request.params.id]);

    const row = result.rows[0];
    if (!row) {
      return Err(ErrorFactory.notFound("Categoria não encontrada", "categoria", request.params.id, COMPONENT));
    }
    return Ok(mapRow(row));
  }),

  update: handler(async (request: FastifyRequest<{ Params: { id: string }, Body: TUpdateCategoriaInput }>, reply) => {
    const { id } = request.params;
    
    const validation = updateCategoriaSchema.safeParse(request.body);
    if (!validation.success) {
      return Err(ErrorFactory.validation(formatZodError(validation.error), COMPONENT));
    }
    const data = validation.data;

    const check = await db.query<TCategoriaDbRow>(`SELECT * FROM categorias WHERE id = ?`, [id]);
    
    const existingRow = check.rows[0];
    if (!existingRow) return Err(ErrorFactory.notFound("Categoria não encontrada", "categoria", id, COMPONENT));
    const fields: string[] = [];
    const values: any[] = [];
    
    if (data.nome !== undefined) { fields.push("nome = ?"); values.push(data.nome); }
    if (data.slug !== undefined) { fields.push("slug = ?"); values.push(data.slug); }
    if (data.icone_url !== undefined) { fields.push("icone_url = ?"); values.push(data.icone_url); }

    if (fields.length === 0) return Ok(mapRow(existingRow));
    values.push(id);

    const sql = `UPDATE categorias SET ${fields.join(", ")} WHERE id = ? RETURNING *`;
    
    try {
      const result = await db.query<TCategoriaDbRow>(sql, values);
      
      const row = result.rows[0];
      if (!row) {
        return Err(ErrorFactory.internalError("Falha ao atualizar categoria", "Database", "UPDATE", COMPONENT));
      }

      return Ok(mapRow(row));
    } catch (error: any) {
      if (error.code === 'SQLITE_CONSTRAINT') {
         return Err(ErrorFactory.conflict("Erro de conflito na atualização", COMPONENT));
      }
      throw error;
    }
  }),

  delete: handler(async (request: FastifyRequest<{ Params: { id: string } }>, reply) => {
    const check = await db.query(`SELECT id FROM categorias WHERE id = ?`, [request.params.id]);
    if (check.rowCount === 0) return Err(ErrorFactory.notFound("Categoria não encontrada", "categoria", request.params.id, COMPONENT));

    await db.query(`DELETE FROM categorias WHERE id = ?`, [request.params.id]);
    
    reply.code(204);
    return Ok(undefined);
  })
});

export const CategoriasRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const controller = createCategoriasController();

  app.post('/', controller.create);
  app.get('/', controller.getAll);
  app.get('/:id', controller.findById);
  app.put('/:id', controller.update);
  app.delete('/:id', controller.delete);
};