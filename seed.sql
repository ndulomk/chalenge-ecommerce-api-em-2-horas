
INSERT OR IGNORE INTO categorias (id, nome, slug, icone_url) 
VALUES ('cat-bikes', 'Ciclismo & Aventura', 'ciclismo', 'https://cdn-icons-png.flaticon.com/512/3714/3714246.png');

INSERT INTO produtos (
    id, 
    user_id, 
    categoria_id, 
    nome, 
    descricao, 
    preco, 
    preco_promocional, 
    imagem_url, 
    estoque, 
    destaque
) VALUES 
-- 1. Mountain Bike (Produto Principal)
(
    'prod-bike-01', 
    (SELECT id FROM usuarios LIMIT 1), 
    'cat-bikes', 
    'Mountain Bike Aro 29 Freio Hidráulico', 
    'Bicicleta perfeita para trilhas e terrenos irregulares. Quadro em alumínio leve, suspensão dianteira com trava e câmbio Shimano de 21 marchas. Ideal para quem busca aventura com segurança.', 
    2499.00, 
    2199.90, 
    'https://images.unsplash.com/photo-1576435728678-38d01d52e3b9?auto=format&fit=crop&w=800&q=80', 
    15, 
    1
),
-- 2. Speed/Road Bike
(
    'prod-bike-02', 
    (SELECT id FROM usuarios LIMIT 1), 
    'cat-bikes', 
    'Bicicleta Speed Carbono Pro', 
    'Desenvolvida para alta performance em asfalto. Quadro aerodinâmico em fibra de carbono, super leve (8kg). Pneus slick 700c e grupo de componentes de competição.', 
    6500.00, 
    NULL, 
    'https://images.unsplash.com/photo-1485965120184-e224f7230c4f?auto=format&fit=crop&w=800&q=80', 
    5, 
    1
),
-- 3. Capacete (Acessório Essencial)
(
    'prod-bike-03', 
    (SELECT id FROM usuarios LIMIT 1), 
    'cat-bikes', 
    'Capacete MTB Ventilado Preto', 
    'Segurança em primeiro lugar. Capacete com design aerodinâmico, 18 entradas de ar para ventilação e ajuste traseiro preciso. Forro removível para lavagem.', 
    189.90, 
    149.90, 
    'https://images.unsplash.com/photo-1557803175-298c921356ae?auto=format&fit=crop&w=800&q=80', 
    50, 
    0
),
-- 4. Bicicleta Urbana (Mobilidade)
(
    'prod-bike-04', 
    (SELECT id FROM usuarios LIMIT 1), 
    'cat-bikes', 
    'Bicicleta Urbana Retro Vintage', 
    'Estilo e conforto para o dia a dia na cidade. Inclui cestinha frontal, paralamas e protetor de corrente. Banco de couro sintético marrom super confortável.', 
    1200.00, 
    NULL, 
    'https://images.unsplash.com/photo-1487966966033-70a32d5612d9?auto=format&fit=crop&w=800&q=80', 
    20, 
    0
),
-- 5. Luzes LED (Segurança)
(
    'prod-bike-05', 
    (SELECT id FROM usuarios LIMIT 1), 
    'cat-bikes', 
    'Kit Luzes LED Recarregável USB', 
    'Seja visto à noite! Kit contendo farol dianteiro branco forte (400 lumens) e pisca traseiro vermelho. Bateria de longa duração e carregamento via USB.', 
    89.90, 
    NULL, 
    'https://images.unsplash.com/photo-1621251336499-a2928df77926?auto=format&fit=crop&w=800&q=80', 
    100, 
    0
),
-- 6. Cadeado (Segurança)
(
    'prod-bike-06', 
    (SELECT id FROM usuarios LIMIT 1), 
    'cat-bikes', 
    'Cadeado U-Lock Aço Reforçado', 
    'Proteção máxima contra roubos. Cadeado tipo U em aço temperado de 14mm, resistente a alicate de corte. Acompanha duas chaves e suporte para quadro.', 
    145.00, 
    129.90, 
    'https://images.unsplash.com/photo-1622396172658-7e44924a7364?auto=format&fit=crop&w=800&q=80', 
    45, 
    0
),
-- 7. Luvas (Vestuário)
(
    'prod-bike-07', 
    (SELECT id FROM usuarios LIMIT 1), 
    'cat-bikes', 
    'Luvas de Ciclismo Gel Meio Dedo', 
    'Evite calos e dormência nas mãos. Palma acolchoada com inserções de gel para absorção de impacto. Tecido respirável na parte superior.', 
    59.90, 
    NULL, 
    'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=800&q=80', 
    80, 
    0
),
-- 8. Bomba de Ar (Manutenção)
(
    'prod-bike-08', 
    (SELECT id FROM usuarios LIMIT 1), 
    'cat-bikes', 
    'Bomba de Ar Portátil de Alumínio', 
    'Leve e compacta, cabe no bolso da camisa. Compatível com válvulas Presta (bico fino) e Schrader (bico grosso). Pressão máxima 100 PSI.', 
    45.50, 
    NULL, 
    'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=800&q=80', 
    60, 
    0
),
-- 9. Bicicleta Infantil
(
    'prod-bike-09', 
    (SELECT id FROM usuarios LIMIT 1), 
    'cat-bikes', 
    'Bicicleta Infantil Aro 16 c/ Rodinhas', 
    'A primeira bike ideal. Acompanha rodinhas laterais removíveis, proteção de corrente total e freios macios para crianças. Design colorido e resistente.', 
    499.00, 
    449.00, 
    'https://images.unsplash.com/photo-1606752765663-125c11d08316?auto=format&fit=crop&w=800&q=80', 
    30, 
    0
),
-- 10. Suporte Caramanhola
(
    'prod-bike-10', 
    (SELECT id FROM usuarios LIMIT 1), 
    'cat-bikes', 
    'Garrafa Térmica Esportiva 700ml', 
    'Mantenha-se hidratado. Garrafa livre de BPA, mantém a água gelada por até 3 horas. Bico com trava anti-vazamento e encaixe padrão para suportes de bicicleta.', 
    35.00, 
    29.90, 
    'https://images.unsplash.com/photo-1602143407151-0111419516eb?auto=format&fit=crop&w=800&q=80', 
    150, 
    0
);