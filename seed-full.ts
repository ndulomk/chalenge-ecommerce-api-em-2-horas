import { db } from "./src/config/database"
import { randomUUID } from "node:crypto";


const ROLES = {
  ADMIN: '1',
  USER: '2'
};

const CATEGORIAS = {
  ELETRONICOS: 'cat-1',
  ROUPAS: 'cat-2',
  CASA: 'cat-3'
};

const USERS = {
  ADMIN: { id: 'user-admin-01', nome: 'Admin System' },
  SELLER: { id: 'user-seller-01', nome: 'Modress Official Store' },
  BUYER: { id: 'user-buyer-01', nome: 'João Cliente' }
};

const PRODUTOS_IMAGENS = [
  { nome: "MacBook Pro M2", cat: CATEGORIAS.ELETRONICOS, preco: 1250000, img: "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80" },
  { nome: "iPhone 15 Pro", cat: CATEGORIAS.ELETRONICOS, preco: 950000, img: "https://images.unsplash.com/photo-1696446701796-da61225697cc?auto=format&fit=crop&w=800&q=80" },
  { nome: "Sony Headphones", cat: CATEGORIAS.ELETRONICOS, preco: 150000, img: "https://images.unsplash.com/photo-1618366712010-f4ae9c647dcb?auto=format&fit=crop&w=800&q=80" },
  { nome: "Jaqueta Jeans", cat: CATEGORIAS.ROUPAS, preco: 25000, img: "https://images.unsplash.com/photo-1576871337632-b9aef4c17ab9?auto=format&fit=crop&w=800&q=80" },
  { nome: "Tênis Nike Air", cat: CATEGORIAS.ROUPAS, preco: 45000, img: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80" },
  { nome: "Poltrona Eames", cat: CATEGORIAS.CASA, preco: 85000, img: "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=800&q=80" },
  { nome: "Luminária Mesa", cat: CATEGORIAS.CASA, preco: 12000, img: "https://images.unsplash.com/photo-1507473888900-52e1ad145986?auto=format&fit=crop&w=800&q=80" },
];

async function seedFull() {
  console.log('Iniciando Seed Completo do Sistema...');
  await db.connect();

  db.transaction(() => {
    try {
      console.log('Limpando banco de dados...');
      db.query(`DELETE FROM itens_pedido`);
      db.query(`DELETE FROM pedidos`);
      db.query(`DELETE FROM carrinho`);
      db.query(`DELETE FROM produtos`);
      db.query(`DELETE FROM sessoes_usuarios`);
      db.query(`DELETE FROM usuarios`);
      db.query(`DELETE FROM categorias`);

      db.query(`INSERT INTO categorias (id, nome, slug, icone_url) VALUES 
        (?, 'Eletrônicos', 'eletronicos', 'cpu'),
        (?, 'Roupas', 'roupas', 'shirt'),
        (?, 'Casa', 'casa', 'home')`, 
        [CATEGORIAS.ELETRONICOS, CATEGORIAS.ROUPAS, CATEGORIAS.CASA]
      );

      console.log('Inserindo usuários...');
      
db.query(
  `INSERT INTO usuarios (id, username, email, password, nome, tipo, role)
   VALUES (?, ?, ?, ?, ?, ?, ?)`,
  [
    USERS.ADMIN.id,
    'admin',
    'admin@softwise.ao',
    'hash123',
    USERS.ADMIN.nome,
    'individual',
    ROLES.ADMIN
  ]
);

db.query(
  `INSERT INTO usuarios (id, username, email, password, nome, tipo, role)
   VALUES (?, ?, ?, ?, ?, ?, ?)`,
  [
    USERS.SELLER.id,
    'modress',
    'loja@modress.ao',
    'hash123',
    USERS.SELLER.nome,
    'loja',
    ROLES.USER  
  ]
);

db.query(
  `INSERT INTO usuarios (id, username, email, password, nome, tipo, role)
   VALUES (?, ?, ?, ?, ?, ?, ?)`,
  [
    USERS.BUYER.id,
    'joao',
    'joao@gmail.com',
    'hash123',
    USERS.BUYER.nome,
    'individual',
    ROLES.USER
  ]
);

      console.log('Inserindo produtos...');
      const createdProductIds: string[] = [];

      for (const p of PRODUTOS_IMAGENS) {
        const pId = randomUUID();
        createdProductIds.push(pId);
        
        db.query(`
          INSERT INTO produtos (id, user_id, categoria_id, nome, descricao, preco, imagem_url, estoque, destaque)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          pId, 
          USERS.SELLER.id, 
          p.cat, 
          p.nome, 
          `Descrição premium do ${p.nome}. Original e com garantia.`, 
          p.preco, 
          p.img, 
          50, 
          1 
        ]);
      }

      console.log('Populando carrinho...');
      db.query(`INSERT INTO carrinho (id, user_id, produto_id, quantidade) VALUES (?, ?, ?, ?)`,
        [randomUUID(), USERS.BUYER.id, createdProductIds[0], 1]
      );

      console.log('Gerando histórico de pedidos...');
      
      const pedidoId = randomUUID();
      const prodVendido = PRODUTOS_IMAGENS[2];
      
      db.query(`
        INSERT INTO pedidos (id, user_id, vendedor_id, status, total, metodo_pagamento, endereco_completo)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [
        pedidoId,
        USERS.BUYER.id,
        USERS.SELLER.id,
        'pago',
        prodVendido.preco,
        'transferencia',
        'Rua das Acácias, 123, Luanda'
      ]);

      db.query(`
        INSERT INTO itens_pedido (id, pedido_id, produto_id, nome_produto, quantidade, preco_unitario, imagem_url)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [
        randomUUID(),
        pedidoId,
        createdProductIds[2], 
        prodVendido.nome,
        1,
        prodVendido.preco,
        prodVendido.img
      ]);

      console.log('SEED COMPLETO REALIZADO COM SUCESSO!');
      
    } catch (error) {
      console.error('Erro durante o seed (Rollback automático):', error);
      throw error; 
    }
  }); 

  await db.disconnect();
}

seedFull();