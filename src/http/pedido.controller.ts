import { z } from "zod";
import { FastifyRequest, FastifyInstance, FastifyPluginAsync } from "fastify";
import { randomUUID } from "node:crypto";
import { db } from "@/config/database.js"; 
import { Ok, Err, ErrorFactory } from "@/utils/result.js";
import { handler } from "@/utils/handler.js";
import { formatZodError } from "@/utils/formatZodError.js";

const COMPONENT = "PedidosController";

enum PedidoStatus {
  PENDENTE = 'pendente',
  PAGO = 'pago',
  ENVIADO = 'enviado',
  CANCELADO = 'cancelado',
  ENTREGUE = 'entregue'
}

const itemPedidoInputSchema = z.object({
  produto_id: z.string().min(1,"ID do produto inválido"),
  quantidade: z.number().int().min(1, "Quantidade deve ser pelo menos 1")
});

const createPedidoSchema = z.object({
  user_id: z.string().min(1,"ID do usuário inválido"),
  vendedor_id: z.string().optional().nullable(), 
  metodo_pagamento: z.string().min(1, "Método de pagamento obrigatório"), 
  endereco_completo: z.string().min(5, "Endereço completo obrigatório"),
  itens: z.array(itemPedidoInputSchema).min(1, "O pedido deve conter pelo menos 1 item")
});

const updatePedidoSchema = z.object({
  status: z.nativeEnum(PedidoStatus).optional(),
  endereco_completo: z.string().optional()
});

type TCreatePedidoInput = z.infer<typeof createPedidoSchema>;
type TUpdatePedidoInput = z.infer<typeof updatePedidoSchema>;

type TPedidoDbRow = {
  id: string;
  user_id: string;
  vendedor_id: string | null;
  status: string;
  total: number;
  metodo_pagamento: string | null;
  endereco_completo: string | null;
  created_at: string;
  updated_at: string;
};

type TItemPedidoDbRow = {
  id: string;
  pedido_id: string;
  produto_id: string | null;
  nome_produto: string | null;
  quantidade: number;
  preco_unitario: number;
  imagem_url: string | null;
};

type TProdutoSnapshot = {
  id: string;
  nome: string;
  preco: number;
  preco_promocional: number | null;
  imagem_url: string | null;
};

type TItemPedidoResponse = {
  id: string;
  produtoId: string | null;
  nomeProduto: string | null;
  quantidade: number;
  precoUnitario: number;
  imagemUrl: string | null;
  subtotal: number;
};

type TPedidoResponse = {
  id: string;
  userId: string;
  vendedorId: string | null;
  status: string;
  total: number;
  metodoPagamento: string | null;
  enderecoCompleto: string | null;
  createdAt: string;
  updatedAt: string;
  itens?: TItemPedidoResponse[];
};

function mapItemRow(row: TItemPedidoDbRow): TItemPedidoResponse {
  return {
    id: row.id,
    produtoId: row.produto_id,
    nomeProduto: row.nome_produto,
    quantidade: row.quantidade,
    precoUnitario: row.preco_unitario,
    imagemUrl: row.imagem_url,
    subtotal: row.quantidade * row.preco_unitario
  };
}

function mapPedidoRow(row: TPedidoDbRow, itens: TItemPedidoDbRow[] = []): TPedidoResponse {
  return {
    id: row.id,
    userId: row.user_id,
    vendedorId: row.vendedor_id,
    status: row.status,
    total: row.total,
    metodoPagamento: row.metodo_pagamento,
    enderecoCompleto: row.endereco_completo,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    itens: itens.length > 0 ? itens.map(mapItemRow) : undefined
  };
}

const createPedidosController = () => ({
  create: handler(async (request: FastifyRequest<{ Body: TCreatePedidoInput }>, reply) => {
    const validation = createPedidoSchema.safeParse(request.body);
    if (!validation.success) {
      return Err(ErrorFactory.validation(formatZodError(validation.error), COMPONENT));
    }
    const data = validation.data;
    const produtoIds = data.itens.map(i => i.produto_id);
    if (produtoIds.length === 0) return Err(ErrorFactory.validation("Sem produtos no pedido", COMPONENT));
    const placeholders = produtoIds.map(() => '?').join(',');
    const produtosQuery = `SELECT id, nome, preco, preco_promocional, imagem_url FROM produtos WHERE id IN (${placeholders})`;
    
    const produtosRes = await db.query<TProdutoSnapshot>(produtosQuery, produtoIds);
    const produtosMap = new Map(produtosRes.rows.map(p => [p.id, p]));

    for (const item of data.itens) {
      if (!produtosMap.has(item.produto_id)) {
        return Err(ErrorFactory.notFound(`Produto ID ${item.produto_id} não encontrado`, "produto", item.produto_id, COMPONENT));
      }
    }

    let totalPedido = 0;
    const itensToInsert = data.itens.map(item => {
      const prod = produtosMap.get(item.produto_id)!;
      const precoFinal = prod.preco_promocional ?? prod.preco;
      
      totalPedido += precoFinal * item.quantidade;

      return {
        id: randomUUID(),
        produto_id: item.produto_id,
        nome_produto: prod.nome, 
        quantidade: item.quantidade,
        preco_unitario: precoFinal, 
        imagem_url: prod.imagem_url 
      };
    });

    const pedidoId = randomUUID();
    
    try {
      const pedidoSql = `
        INSERT INTO pedidos (
          id, user_id, vendedor_id, status, total, metodo_pagamento, endereco_completo, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING *
      `;

      const pedidoRes = await db.query<TPedidoDbRow>(pedidoSql, [
        pedidoId,
        data.user_id,
        data.vendedor_id || null,
        PedidoStatus.PENDENTE,
        totalPedido,
        data.metodo_pagamento,
        data.endereco_completo
      ]);

      const createdPedido = pedidoRes.rows[0];
      if (!createdPedido) throw new Error("Falha crítica ao criar registro do pedido");

      const createdItens: TItemPedidoDbRow[] = [];
      
      for (const itemData of itensToInsert) {
        const itemSql = `
          INSERT INTO itens_pedido (
            id, pedido_id, produto_id, nome_produto, quantidade, preco_unitario, imagem_url
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
          RETURNING *
        `;
        
        const itemRes = await db.query<TItemPedidoDbRow>(itemSql, [
          itemData.id,
          pedidoId,
          itemData.produto_id,
          itemData.nome_produto,
          itemData.quantidade,
          itemData.preco_unitario,
          itemData.imagem_url
        ]);
        
        if (itemRes.rows[0]) createdItens.push(itemRes.rows[0]);
      }

      reply.code(201);
      return Ok(mapPedidoRow(createdPedido, createdItens));

    } catch (error: any) {
      console.error("Erro na criação do pedido, tentando rollback...", error);
      await db.query(`DELETE FROM pedidos WHERE id = ?`, [pedidoId]).catch(() => console.error("Falha no rollback manual"));
      
      return Err(ErrorFactory.internalError("Falha ao processar pedido", "Database", "TRANSACTION", COMPONENT));
    }
  }),

  getAll: handler(async (request: FastifyRequest<{ Querystring: { page?: number, limit?: number, user_id?: string, vendedor_id?: string, status?: string } }>) => {
    const page = Number(request.query.page) || 1;
    const limit = Number(request.query.limit) || 10;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: any[] = [];

    if (request.query.user_id) {
        conditions.push("user_id = ?");
        params.push(request.query.user_id);
    }
    if (request.query.vendedor_id) {
        conditions.push("vendedor_id = ?");
        params.push(request.query.vendedor_id);
    }
    if (request.query.status) {
        conditions.push("status = ?");
        params.push(request.query.status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const dataSql = `
      SELECT * FROM pedidos 
      ${whereClause}
      ORDER BY created_at DESC 
      LIMIT ? OFFSET ?
    `;
    
    const countSql = `SELECT COUNT(*) as total FROM pedidos ${whereClause}`;

    const [dataRes, countRes] = await Promise.all([
      db.query<TPedidoDbRow>(dataSql, [...params, limit, offset]),
      db.query<{total: number}>(countSql, params)
    ]);

    return Ok({
      status:"success",
      data: dataRes.rows.map(r => mapPedidoRow(r)), 
      pagination: {
        total: countRes.rows[0]?.total ?? 0,
        page,
        limit,
        totalPages: Math.ceil((countRes.rows[0]?.total ?? 0) / limit)
      }
    });
  }),

  findById: handler(async (request: FastifyRequest<{ Params: { id: string } }>) => {
    const pedidoSql = `SELECT * FROM pedidos WHERE id = ?`;
    const pedidoRes = await db.query<TPedidoDbRow>(pedidoSql, [request.params.id]);
    const pedidoRow = pedidoRes.rows[0];

    if (!pedidoRow) {
      return Err(ErrorFactory.notFound("Pedido não encontrado", "pedido", request.params.id, COMPONENT));
    }
    const itensSql = `SELECT * FROM itens_pedido WHERE pedido_id = ?`;
    const itensRes = await db.query<TItemPedidoDbRow>(itensSql, [request.params.id]);

    return Ok(mapPedidoRow(pedidoRow, itensRes.rows));
  }),

  update: handler(async (request: FastifyRequest<{ Params: { id: string }, Body: TUpdatePedidoInput }>, reply) => {
    const { id } = request.params;
    
    const validation = updatePedidoSchema.safeParse(request.body);
    if (!validation.success) {
      return Err(ErrorFactory.validation(formatZodError(validation.error), COMPONENT));
    }
    const data = validation.data;

    const check = await db.query<TPedidoDbRow>(`SELECT * FROM pedidos WHERE id = ?`, [id]);
    const existingRow = check.rows[0];
    if (!existingRow) return Err(ErrorFactory.notFound("Pedido não encontrado", "pedido", id, COMPONENT));

    const fields: string[] = [];
    const values: any[] = [];
    
    if (data.status !== undefined) { fields.push("status = ?"); values.push(data.status); }
    if (data.endereco_completo !== undefined) { fields.push("endereco_completo = ?"); values.push(data.endereco_completo); }

    if (fields.length === 0) return Ok(mapPedidoRow(existingRow));

    fields.push("updated_at = CURRENT_TIMESTAMP");
    values.push(id);

    const sql = `UPDATE pedidos SET ${fields.join(", ")} WHERE id = ? RETURNING *`;
    
    const result = await db.query<TPedidoDbRow>(sql, values);
    
    const updatedRow = result.rows[0];
    if (!updatedRow) {
        return Err(ErrorFactory.internalError("Falha ao atualizar pedido", "Database", "UPDATE", COMPONENT));
    }
    
    return Ok(mapPedidoRow(updatedRow));
  }),

  delete: handler(async (request: FastifyRequest<{ Params: { id: string } }>, reply) => {
    const check = await db.query(`SELECT id FROM pedidos WHERE id = ?`, [request.params.id]);
    if (check.rowCount === 0) return Err(ErrorFactory.notFound("Pedido não encontrado", "pedido", request.params.id, COMPONENT));
    await db.query(`DELETE FROM pedidos WHERE id = ?`, [request.params.id]);
    
    reply.code(204);
    return Ok(undefined);
  })
});

export const PedidosRoutes: FastifyPluginAsync = async (app: FastifyInstance) => {
  const controller = createPedidosController();

  app.post('/', controller.create);
  app.get('/', controller.getAll);
  app.get('/:id', controller.findById);
  app.put('/:id', controller.update);
  app.delete('/:id', controller.delete);
};