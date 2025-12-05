
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS usuarios (
    id TEXT PRIMARY KEY,
    username TEXT, 
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    nome TEXT,
    avatar_url TEXT,
    tipo TEXT DEFAULT 'cliente', 
    role TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_usuarios_email ON usuarios(email);
CREATE INDEX IF NOT EXISTS idx_usuarios_username ON usuarios(username);;
CREATE INDEX IF NOT EXISTS idx_usuarios_tipo ON usuarios(tipo);

CREATE TABLE IF NOT EXISTS categorias (
    id TEXT PRIMARY KEY,
    nome TEXT NOT NULL,
    slug TEXT,
    icone_url TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS produtos (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL, 
    categoria_id TEXT,
    nome TEXT NOT NULL,
    descricao TEXT, 
    preco REAL NOT NULL DEFAULT 0,
    preco_promocional REAL,
    imagem_url TEXT,
    estoque INTEGER DEFAULT 100, 
    destaque INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    FOREIGN KEY (categoria_id) REFERENCES categorias(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS carrinho (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    produto_id TEXT NOT NULL,
    quantidade INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE CASCADE,
    UNIQUE(user_id, produto_id)
);

CREATE TABLE IF NOT EXISTS pedidos (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    vendedor_id TEXT, 
    status TEXT DEFAULT 'pendente',
    total REAL NOT NULL,
    metodo_pagamento TEXT, 
    endereco_completo TEXT, 
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    FOREIGN KEY (vendedor_id) REFERENCES usuarios(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS itens_pedido (
    id TEXT PRIMARY KEY,
    pedido_id TEXT NOT NULL,
    produto_id TEXT, 
    nome_produto TEXT, 
    quantidade INTEGER DEFAULT 1,
    preco_unitario REAL,
    imagem_url TEXT,
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
    FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE SET NULL
);

INSERT OR IGNORE INTO categorias (id, nome, slug) VALUES 
('cat-1', 'Eletrônicos', 'eletronicos'),
('cat-2', 'Roupas', 'roupas'),
('cat-3', 'Casa', 'casa');