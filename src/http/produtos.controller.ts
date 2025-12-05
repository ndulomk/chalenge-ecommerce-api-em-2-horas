import { z } from "zod";
import { FastifyRequest, FastifyInstance, FastifyPluginAsync } from "fastify";
import { randomUUID } from "node:crypto";
import { db } from "@/config/database.js"; 
import { Ok, Err, ErrorFactory } from "@/utils/result.js";
import { handler } from "@/utils/handler.js";
import { formatZodError } from "@/utils/formatZodError.js";

const COMPONENT = "ProdutosController";

const createProdutoSchema = z.object({
  user_id: z.string().min(1, "ID do vendedor inválido"),
  categoria_id: z.string().min(1, "ID do vendedor inválido"),
  nome: z.string().min(1, "Nome é obrigatório"),
  descricao: z.string().optional().nullable(),
  preco: z.number().min(0, "Preço não pode ser negativo").default(0),
  preco_promocional: z.number().min(0).optional().nullable(),
  imagem_url: z.string().url("URL da imagem inválida").optional().nullable(),
  estoque: z.number().int().min(0, "Estoque não pode ser negativo").default(100),
  destaque: z.number().int().min(0).max(1).default(0)
});

const updateProdutoSchema = createProdutoSchema.partial().omit({ user_id: true }); 
type TCreateProdutoInput = z.infer<typeof createProdutoSchema>;
type TUpdateProdutoInput = z.infer<typeof updateProdutoSchema>;

type TProdutoDbRow = {
  id: string;
  user_id: string;
  categoria_id: string | null;
  nome: string;
  descricao: string | null;
  preco: number;
  preco_promocional: number | null;
  imagem_url: string | null;
  estoque: number;
  destaque: number;
  created_at: string;
  updated_at: string;
};

type TProdutoResponse = {
  id: string;
  userId: string;
  categoriaId: string | null;
  nome: string;
  descricao: string | null;
  preco: number;
  precoPromocional: number | null;
  imagemUrl: string | null;
  estoque: number;
  destaque: boolean;
  createdAt: string;
  updatedAt: string;
};

function mapRow(row: TProdutoDbRow): TProdutoResponse {
  return {
    id: row.id,
    userId: row.user_id,
    categoriaId: row.categoria_id,
    nome: row.nome,
    descricao: row.descricao,
    preco: row.preco,
    precoPromocional: row.preco_promocional,
    imagemUrl: row.imagem_url,
    estoque: row.estoque,
    destaque: row.destaque === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

const createProdutosController = () => ({

  create: handler(async (request: FastifyRequest<{ Body: TCreateProdutoInput }>, reply) => {
    const validation = createProdutoSchema.safeParse(request.body);
    if (!validation.success) {
      return Err(ErrorFactory.validation(formatZodError(validation.error), COMPONENT));
    }
    const data = validation.data;
    const newId = randomUUID();

    if (data.categoria_id) {
        const catCheck = await db.query(`SELECT id FROM categorias WHERE id = ?`, [data.categoria_id]);
        if (catCheck.rowCount === 0) {
            return Err(ErrorFactory.validation("Categoria informada não existe", "categoria_id", COMPONENT));
        }
    }

    const sql = `
      INSERT INTO produtos (
        id, user_id, categoria_id, nome, descricao, preco, preco_promocional, 
        imagem_url, estoque, destaque, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING *
    `;
    
    try {
      const result = await db.query<TProdutoDbRow>(sql, [
        newId,
        data.user_id,
        data.categoria_id || null,
        data.nome,
        data.descricao || null,
        data.preco,
        data.preco_promocional || null,
        data.imagem_url || null,
        data.estoque,
        data.destaque
      ]);
      
      const row = result.rows[0];
      if (!row) {
        return Err(ErrorFactory.internalError("Falha ao criar produto: nenhum dado retornado", "Database", "INSERT", COMPONENT));
      }

      reply.code(201);
      return Ok(mapRow(row));
    } catch (error: any) {
      if (error.code === 'SQLITE_CONSTRAINT') {
         return Err(ErrorFactory.conflict("Erro de integridade referencial", COMPONENT));
      }
      throw error;
    }
  }),

  getAll: handler(async (request: FastifyRequest<{ Querystring: { page?: number, limit?: number, destaque?: number } }>) => {
    const page = Number(request.query.page) || 1;
    const limit = Number(request.query.limit) || 10;
    const offset = (page - 1) * limit;
    const conditions: string[] = [];
    const params: any[] = [];

    if (request.query.destaque !== undefined) {
        conditions.push("destaque = ?");
        params.push(Number(request.query.destaque));
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const dataSql = `
      SELECT * FROM produtos 
      ${whereClause}
      ORDER BY created_at DESC 
      LIMIT ? OFFSET ?
    `;
    
    const countSql = `SELECT COUNT(*) as total FROM produtos ${whereClause}`;

    const [dataRes, countRes] = await Promise.all([
      db.query<TProdutoDbRow>(dataSql, [...params, limit, offset]),
      db.query<{total: number}>(countSql, params)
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
    const sql = `SELECT * FROM produtos WHERE id = ?`;
    const result = await db.query<TProdutoDbRow>(sql, [request.params.id]);

    const row = result.rows[0];
    if (!row) {
      return Err(ErrorFactory.notFound("Produto não encontrado", "produto", request.params.id, COMPONENT));
    }
    return Ok(mapRow(row));
  }),

  update: handler(async (request: FastifyRequest<{ Params: { id: string }, Body: TUpdateProdutoInput }>, reply) => {
    const { id } = request.params;
    
    const validation = updateProdutoSchema.safeParse(request.body);
    if (!validation.success) {
      return Err(ErrorFactory.validation(formatZodError(validation.error), COMPONENT));
    }
    const data = validation.data;

    const check = await db.query<TProdutoDbRow>(`SELECT * FROM produtos WHERE id = ?`, [id]);
    
    const existingRow = check.rows[0];
    if (!existingRow) return Err(ErrorFactory.notFound("Produto não encontrado", "produto", id, COMPONENT));

    const fields: string[] = [];
    const values: any[] = [];
    
    if (data.categoria_id !== undefined) { fields.push("categoria_id = ?"); values.push(data.categoria_id); }
    if (data.nome !== undefined) { fields.push("nome = ?"); values.push(data.nome); }
    if (data.descricao !== undefined) { fields.push("descricao = ?"); values.push(data.descricao); }
    if (data.preco !== undefined) { fields.push("preco = ?"); values.push(data.preco); }
    if (data.preco_promocional !== undefined) { fields.push("preco_promocional = ?"); values.push(data.preco_promocional); }
    if (data.imagem_url !== undefined) { fields.push("imagem_url = ?"); values.push(data.imagem_url); }
    if (data.estoque !== undefined) { fields.push("estoque = ?"); values.push(data.estoque); }
    if (data.destaque !== undefined) { fields.push("destaque = ?"); values.push(data.destaque); }

    if (fields.length === 0) return Ok(mapRow(existingRow));

    fields.push("updated_at = CURRENT_TIMESTAMP");
    values.push(id);

    const sql = `UPDATE produtos SET ${fields.join(", ")} WHERE id = ? RETURNING *`;
    
    try {
      const result = await db.query<TProdutoDbRow>(sql, values);
      
      const row = result.rows[0];
      if (!row) {
        return Err(ErrorFactory.internalError("Falha ao atualizar produto", "Database", "UPDATE", COMPONENT));
      }

      return Ok(mapRow(row));
    } catch (error: any) {
      if (error.code === 'SQLITE_CONSTRAINT') {
         return Err(ErrorFactory.conflict("Erro de integridade (verifique categoria)", COMPONENT));
      }
      throw error;
    }
  }),

  delete: handler(async (request: FastifyRequest<{ Params: { id: string } }>, reply) => {
    const check = await db.query(`SELECT id FROM produtos WHERE id = ?`, [request.params.id]);
    if (check.rowCount === 0) return Err(ErrorFactory.notFound("Produto não encontrado", "produto", request.params.id, COMPONENT));

    await db.query(`DELETE FROM produtos WHERE id = ?`, [request.params.id]);
    
    reply.code(204);
    return Ok(undefined);
  })
});

export const ProdutosRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const controller = createProdutosController();

  app.post('/', controller.create);
  app.get('/', controller.getAll);
  app.get('/:id', controller.findById);
  app.put('/:id', controller.update);
  app.delete('/:id', controller.delete);
};