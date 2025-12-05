import { z } from "zod";
import { FastifyRequest, FastifyInstance, FastifyPluginAsync } from "fastify";
import { randomUUID } from "node:crypto";
import { db } from "@/config/database.js"; 
import { Ok, Err, ErrorFactory } from "@/utils/result.js";
import { handler } from "@/utils/handler.js";
import { formatZodError } from "@/utils/formatZodError.js";

const COMPONENT = "CarrinhoController";

const createCarrinhoSchema = z.object({
  user_id: z.string().min(1, "ID do usuário inválido"),
  produto_id: z.string().min(1, "ID do produto inválido"),
  quantidade: z.number().int().min(1, "Quantidade deve ser pelo menos 1").default(1)
});

const updateCarrinhoSchema = z.object({
  quantidade: z.number().int().min(1, "Quantidade deve ser pelo menos 1")
}).partial();

type TCreateCarrinhoInput = z.infer<typeof createCarrinhoSchema>;
type TUpdateCarrinhoInput = z.infer<typeof updateCarrinhoSchema>;

type TCarrinhoDbRow = {
  id: string;
  user_id: string;
  produto_id: string;
  quantidade: number;
  created_at: string;
};

type TCarrinhoResponse = {
  id: string;
  userId: string;
  produtoId: string;
  quantidade: number;
  createdAt: string;
};

function mapRow(row: TCarrinhoDbRow): TCarrinhoResponse {
  return {
    id: row.id,
    userId: row.user_id,
    produtoId: row.produto_id,
    quantidade: row.quantidade,
    createdAt: row.created_at
  };
}

const createCarrinhoController = () => ({

  create: handler(async (request: FastifyRequest<{ Body: TCreateCarrinhoInput }>, reply) => {
    const validation = createCarrinhoSchema.safeParse(request.body);
    if (!validation.success) {
      return Err(ErrorFactory.validation(formatZodError(validation.error), COMPONENT));
    }
    const data = validation.data;
    const newId = randomUUID();

    const prodCheck = await db.query(`SELECT id FROM produtos WHERE id = ?`, [data.produto_id]);
    if (prodCheck.rowCount === 0) {
        return Err(ErrorFactory.validation("Produto não encontrado", "produto_id", COMPONENT));
    }

    const sql = `
      INSERT INTO carrinho (
        id, user_id, produto_id, quantidade, created_at
      )
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
      RETURNING *
    `;
    
    try {
      const result = await db.query<TCarrinhoDbRow>(sql, [
        newId,
        data.user_id,
        data.produto_id,
        data.quantidade
      ]);
      
      const row = result.rows[0];
      if (!row) {
        return Err(ErrorFactory.internalError("Falha ao adicionar item ao carrinho", "Database", "INSERT", COMPONENT));
      }

      reply.code(201);
      return Ok(mapRow(row));
    } catch (error: any) {
      if (error.code === 'SQLITE_CONSTRAINT') {
         return Err(ErrorFactory.conflict("Este produto já está no carrinho deste usuário", COMPONENT));
      }
      throw error;
    }
  }),

  getAll: handler(async (request: FastifyRequest<{ Querystring: { page?: number, limit?: number, user_id?: string } }>) => {
    const page = Number(request.query.page) || 1;
    const limit = Number(request.query.limit) || 10;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: any[] = [];

    if (request.query.user_id) {
        conditions.push("user_id = ?");
        params.push(request.query.user_id);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const dataSql = `
      SELECT * FROM carrinho 
      ${whereClause}
      ORDER BY created_at DESC 
      LIMIT ? OFFSET ?
    `;
    
    const countSql = `SELECT COUNT(*) as total FROM carrinho ${whereClause}`;

    const [dataRes, countRes] = await Promise.all([
      db.query<TCarrinhoDbRow>(dataSql, [...params, limit, offset]),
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
    const sql = `SELECT * FROM carrinho WHERE id = ?`;
    const result = await db.query<TCarrinhoDbRow>(sql, [request.params.id]);

    const row = result.rows[0];
    if (!row) {
      return Err(ErrorFactory.notFound("Item do carrinho não encontrado", "carrinho", request.params.id, COMPONENT));
    }
    return Ok(mapRow(row));
  }),

  update: handler(async (request: FastifyRequest<{ Params: { id: string }, Body: TUpdateCarrinhoInput }>, reply) => {
    const { id } = request.params;
    
    const validation = updateCarrinhoSchema.safeParse(request.body);
    if (!validation.success) {
      return Err(ErrorFactory.validation(formatZodError(validation.error), COMPONENT));
    }
    const data = validation.data;

    const check = await db.query<TCarrinhoDbRow>(`SELECT * FROM carrinho WHERE id = ?`, [id]);
    
    const existingRow = check.rows[0];
    if (!existingRow) return Err(ErrorFactory.notFound("Item do carrinho não encontrado", "carrinho", id, COMPONENT));

    const fields: string[] = [];
    const values: any[] = [];
    
    if (data.quantidade !== undefined) { fields.push("quantidade = ?"); values.push(data.quantidade); }

    if (fields.length === 0) return Ok(mapRow(existingRow));

    values.push(id);

    const sql = `UPDATE carrinho SET ${fields.join(", ")} WHERE id = ? RETURNING *`;
    
    try {
      const result = await db.query<TCarrinhoDbRow>(sql, values);
      
      const row = result.rows[0];
      if (!row) {
        return Err(ErrorFactory.internalError("Falha ao atualizar carrinho", "Database", "UPDATE", COMPONENT));
      }

      return Ok(mapRow(row));
    } catch (error: any) {
      throw error;
    }
  }),

  delete: handler(async (request: FastifyRequest<{ Params: { id: string } }>, reply) => {
    const check = await db.query(`SELECT id FROM carrinho WHERE id = ?`, [request.params.id]);
    if (check.rowCount === 0) return Err(ErrorFactory.notFound("Item do carrinho não encontrado", "carrinho", request.params.id, COMPONENT));

    await db.query(`DELETE FROM carrinho WHERE id = ?`, [request.params.id]);
    
    reply.code(204);
    return Ok(undefined);
  })
});

export const CarrinhoRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const controller = createCarrinhoController();

  app.post('/', controller.create);
  app.get('/', controller.getAll);
  app.get('/:id', controller.findById);
  app.put('/:id', controller.update);
  app.delete('/:id', controller.delete);
};