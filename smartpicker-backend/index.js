const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());
const PORT = 3000;

//configurar ligacao com a BD
const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'smartpicker_db',
    password: '',
    port: 5432,
});

app.get('/api/encomendas/pendentes', async (req, res) => {
    try {
        const query = `
        SELECT 
            e.tipo_encomenda, 
            MIN(e.hora_limite) as hora_limite, 
            COUNT(i.id) as num_linhas
        FROM encomendas e
        LEFT JOIN itens_encomenda i ON e.id = i.encomenda_id
        WHERE e.status = 'pendente'
        GROUP BY e.tipo_encomenda
        ORDER BY hora_limite ASC`;

        const resultado = await pool.query(query);
        res.json(resultado.rows);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: "Erro ao ligar a base de dados" });
    }
})

app.post('/api/encomendas/:id/pausar', async (req, res) => {
    const id = req.params.id;

    try {
        const query = `
            UPDATE encomendas
            SET status = 'em_pausa' 
            WHERE id = $1`;

        await pool.query(query, [id]);
        res.json({ sucesso: true, mensagem: `Encomenda ${id} colocado em pendente` });

    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: "Erro ao colocar encomenda em pausa" });
    }
});

//Reclamar uma encomenda (Puxar)
app.post('/api/lotes/:tipo/reclamar', async (req, res) => {
    //const idEncomenda = req.params.id;
    const tipoLote = req.params.tipo;
    const idPicker = 1; // Ainda n existe picker por isso o id default e 1
    const limiteLote = tipoLote === 'qcommerce' ? 1 : 4;

    console.log(`Recebi um pedido para reclamar lote do tipo ${tipoLote}`);

    try {
        //console.log(`Recebi um pedido para reclamar lote do tipo ${tipoLote}`);
        //checar se picker tem trbalaho
        const checkQ = `Select count(*) from encomendas where picker_id = $1 and status in ('em_progresso', 'em_pausa')`;
        const checkResult = await pool.query(checkQ, [idPicker]);

        console.log(`Recebi um pedido para reclamar lote do tipo ${tipoLote}`);

        if (parseInt(checkResult.rows[0].count) > 0) {
            return res.status(403).json({
                sucesso: false,
                mensagem: "erro o utilizador ja tem trbalaho!"
            });
        }

        //Logica "anti-race condition"
        const query = `
        UPDATE encomendas 
        SET status = 'em_progresso', picker_id = $1
        WHERE id in (
            Select id from encomendas 
            where tipo_encomenda = $2 and status = 'pendente'
            order by hora_limite asc nulls last
            limit $3
            for update skip locked
            )
            and status = 'pendente'
            returning id`;

        const resultado = await pool.query(query, [idPicker, tipoLote, limiteLote]);

        if (resultado.rowCount === 0) {
            //se nenhuma linha foi afetada então alguem puxou antes
            return res.status(409).json({ sucesso: false, mensagem: "Já nao ha missoes para este setor" });
        }
        //SUCESSO
        res.json({ sucesso: true, mensgaem: "Encomenda reclamada com sucesso" });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: "ERRO ao reclamar encomenda." });
    }
});


app.post('/api/encomendas/:id/terminar', async (req, res) => {
    const idEnc = req.params.id;
    const idPicker = 1;
    let client;
    try {
        client = await pool.connect();
        await client.query('BEGIN');

        const query = `
        UPDATE encomendas 
        SET status = 'concluida' 
        WHERE id = $1 AND picker_id = $2 AND status = 'em_progresso'
        RETURNING pedido_global_id`;

        const resquery = await client.query(query, [idEnc, idPicker]);
        if (resquery.rowCount === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                sucesso: false,
                mensagem: 'encomenda nao existe neste picker ou nao esta em progresso!'
            });
        }

        const pedido = resquery.rows[0].pedido_global_id;

        const queryPendentes = `
                    SELECT COUNT(*) AS total_pendentes
                    FROM encomendas
                    WHERE pedido_global_id = $1
                    AND status <> 'concluida';
            `

        const resultadoPendentes = await client.query(queryPendentes, [pedido]);

        const totalPendentes = parseInt(resultadoPendentes.rows[0].total_pendentes, 10);

        let pedidoPronto = false;

        if (totalPendentes === 0) {
            const queryAtualizarPedido = `
        UPDATE pedidos_globais
        SET status = 'pronto'
        WHERE id = $1;`;

            await client.query(queryAtualizarPedido, [pedido]);
            pedidoPronto = true;
        }

        await client.query('COMMIT');

        return res.status(200).json({
            sucesso: true,
            mensagem: 'Encomenda concluída com sucesso',
            pedido_global_id: pedido,
            pedido_pronto: pedidoPronto
        });

    } catch (erro) {
        if (client) {
            await client.query('ROLLBACK');
        }
        console.error(erro);
        res.status(500).json({ erro: "Erro ao temrinarn encomenda" });
    } finally {
        if (client) {
            client.release();
        }
    }

});

//ver encomenda puxada
app.get('/api/encomendas/ativa', async (req, res) => {
    const idPicker = 1;
    try {
        const query = `
      SELECT 
        e.id as encomenda_id,
        p.nome, 
        p.ean, 
        i.quantidade, 
        l.corredor, 
        l.prateleira
      FROM encomendas e
      JOIN itens_encomenda i ON e.id = i.encomenda_id
      JOIN produtos p ON i.produto_id = p.id
      LEFT JOIN localizacoes l ON p.id = l.produto_id
      WHERE e.picker_id = $1 AND e.status = 'em_progresso'
      ORDER BY l.corredor ASC, l.prateleira ASC
    `;

        const resultado = await pool.query(query, [idPicker]);
        res.json(resultado.rows);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: "Erro ao buscar lista de picking" });
    }
})

app.get('/api/encomendas/minhas/:pickerId', async (req, res) => {
    const idPicker = req.params.pickerId;
    try {
        const query = `
        SELECT tipo_encomenda, MIN(hora_limite) AS hora_limite, COUNT(id) AS total_caixas, status
        FROM encomendas 
        WHERE picker_id = $1 AND status IN ('em_progresso', 'em_pausa', 'atribuida') 
        GROUP BY tipo_encomenda, status`;

        const { rows } = await pool.query(query, [idPicker]);
        res.json(rows);

    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: "erro ao carregar" });
    }
})

app.post('/api/lotes/:tipo/iniciar', async (req, res) => {
    const tipoLote = req.params.tipo;
    const idPicker = 1; // id picker

    let client;

    try {

        client = await pool.connect();
        await client.query('BEGIN');

        const queryCheck = `SELECT COUNT(*) FROM encomendas WHERE picker_id = $1 AND STATUS IN ('em_progresso', 'em_pausa')`;
        const checkResult = await client.query(queryCheck, [idPicker]);

        console.log('Recebi um pedido para iniciar uma encomenda');

        if (parseInt(checkResult.rows[0].count) > 0) {

            await client.query('ROLLBACK');

            return res.status(409).json({
                sucesso: false,
                mensagem: "erro o user ja tem trabalho!"
            });
        }

        const query = `
            UPDATE encomendas 
            SET status = 'em_progresso'
            where id = (SELECT id FROM encomendas 
                        WHERE status = 'atribuida' AND picker_id = $1 AND tipo_encomenda = $2
                        ORDER BY hora_limite ASC NULLS LAST
                        LIMIT 1)
            returning id, pedido_global_id;`

        const resultado = await client.query(query, [idPicker, tipoLote]);
        if (resultado.rowCount === 0) {


            await client.query('ROLLBACK');

            return res.status(404).json({
                sucesso: false,
                mensagem: 'Nao existe nenhuma encomenda com "atribuida"'
            });
        }

        const pedidoGlobalID = resultado.rows[0].pedido_global_id;
        const updateRequesteQCommerce = `UPDATE pedidos_globais SET status = 'em_preparacao' WHERE id = $1`

        await client.query(updateRequesteQCommerce, [pedidoGlobalID]);

        await client.query('COMMIT');

        res.json({
            sucesso: true,
            mensagem: 'missao iniciada',
            encomenda_id: resultado.rows[0].id
        });

    } catch (erro) {
        if (client) {
            await client.query('ROLLBACK');
        }
        console.error(erro);
        res.status(500).json({
            sucesso: false,
            mensagem: 'erro ao aceder à missao'
        });
    } finally {
        if (client) {
            client.release();
        }
    }
});

app.post('/api/pedidos-globais/:pedidoId/atribuir_rota', async (req, res) => {
    const pedId = Number(req.params.pedidoId);
    const rota_id = Number(req.body.rota_id);

    if (!Number.isInteger(pedId) || pedId <= 0) {
        return res.status(400).json({
            sucesso: false,
            mensagem: 'Id do pedido não é valido'
        });
    }

    if (!Number.isInteger(rota_id) || rota_id <= 0) {
        return res.status(400).json({
            sucesso: false,
            mensagem: 'Id da rota nao é valida'
        });
    }

    let client;
    try {
        client = await pool.connect();
        await client.query('BEGIN');

        const pedidoQuey = `SELECT id, canal, janela_entrega_id, rota_id, data_entrega::date::text AS data_entrega
                            FROM pedidos_globais
                            WHERE id = $1
                            FOR UPDATE;`
        const resposta = await client.query(pedidoQuey, [pedId]);

        if (resposta.rowCount === 0) {
            await client.query('ROLLBACK');

            return res.status(404).json({
                sucesso: false,
                mensagem: 'O pedido não foi encontrado'
            });
        }

        const pedido = resposta.rows[0];

        if (pedido.canal !== 'domicilio' || pedido.rota_id !== null) {
            await client.query('ROLLBACK');
            return res.status(409).json({
                sucesso: false,
                mensagem: 'erroo a atruibuir rota'
            });
        }

        const searchRot = `SELECT id, janela_entrega_id, status, hora_saida, 
                            hora_saida::date::text AS data_saida
                           FROM rotas
                           WHERE id = $1;`

        const resSearchRot = await client.query(searchRot, [rota_id]);


        if (resSearchRot.rowCount === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                sucesso: false,
                mensagem: "o ID da rota nao foi encontrado"
            });
        }
        const rota = resSearchRot.rows[0]

        if (rota.data_saida !== pedido.data_entrega) {
            await client.query('ROLLBACK');
            return res.status(409).json({
                sucesso: false,
                mensagem: 'data da rota nao corresponde a data de entrega'
            });
        }

        if (rota.status !== 'planeada') {
            await client.query('ROLLBACK');

            return res.status(409).json({
                sucesso: false,
                mensagem: "Rota nao tem estado pleaneada!"
            });
        }
        if (rota.janela_entrega_id !== pedido.janela_entrega_id) {
            await client.query('ROLLBACK');
            return res.status(409).json({
                sucesso: false,
                mensagem: "Janela temporal do pedido não e igual ao da rota"
            });
        }

        //calcular hora limite de preparacao
        const horaLimite = new Date(rota.hora_saida);
        horaLimite.setMinutes(horaLimite.getMinutes() - 30);

        const queryUpdatePed = `UPDATE pedidos_globais 
                                SET rota_id = $1, hora_limite = $2, status = 'em_preparacao'
                                WHERE id = $3`

        await client.query(queryUpdatePed, [rota_id, horaLimite, pedId]);


        const queryUpdateEnc = `UPDATE encomendas
                                SET status = 'pendente', hora_limite = $1
                                WHERE pedido_global_id = $2 AND status = 'aguarda_rota'
                                RETURNING id;`
        const udapteenc = await client.query(queryUpdateEnc, [horaLimite, pedId]);
        if (udapteenc.rowCount === 0) {
            await client.query('ROLLBACK');
            return res.status(409).json({
                sucesso: false,
                mensagem: 'Não existe pedidos a aguardar rota'
            });
        }

        await client.query('COMMIT');
        return res.status(200).json({
            sucesso: true,
            mensagem: "sucesso",
            pedido_id: pedId,
            rota_id,
            hora_limite: horaLimite,
            missoes: udapteenc.rowCount
        });

    } catch (erro) {
        if (client) {
            await client.query('ROLLBACK');
        }
        console.error(erro);
        res.status(500).json({
            erro: "erro interno no servidor"
        });

    } finally {
        if (client) {
            client.release();
        }
    }

});

app.post('/api/lotes/:tipo/retomar', async (req, res) => {
    const tipoLote = req.params.tipo;
    const idPicker = 1;
    try {
        const query = `
        UPDATE encomendas 
        SET status = 'em_progresso' 
        WHERE picker_id = $1
            AND tipo_encomenda = $2
            AND status = 'em_pausa'
        RETURNING id`;

        const resultado = await pool.query(query, [idPicker, tipoLote]);

        if (resultado.rowCount === 0) {
            return res.status(404).json({
                sucesso: false,
                mensagem: 'Não existe nemnhum lote puxado'
            });
        }
        res.json({
            sucesso: true,
            mensagem: 'Lote retomado com sucesso!',
        });
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            sucesso: false,
            mensagem: 'erro ao retomar o lote'
        });
    }
})

app.post('/api/rotas', async (req, res) => {
    const janelaEntregaId = Number(req.body.janela_entrega_id);
    const horaSaida = new Date(req.body.hora_saida);

    if (!Number.isInteger(janelaEntregaId) || janelaEntregaId <= 0) {
        return res.status(400).json({
            sucesso: false,
            mensagem: 'id da janela invalido'
        });
    }

    if (Number.isNaN(horaSaida.getTime())) {
        return res.status(400).json({
            sucesso: false,
            mensagem: 'Hora de saída inválida'
        });
    }

    if (horaSaida.getTime() <= Date.now()) {
        return res.status(400).json({
            sucesso: false,
            mensagem: 'Nao e possivel!!!'
        });
    }
    let client;
    try {
        client = await pool.connect();
        await client.query('BEGIN');

        const queryJanela = `SELECT * FROM janelas_entrega
                             WHERE id = $1 and ativa = true`

        const resultado = await client.query(queryJanela, [janelaEntregaId]);

        if (resultado.rowCount === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                sucesso: false,
                mensagem: 'Janela nao existe'
            });
        }
        const updateQuery = `INSERT INTO rotas (janela_entrega_id, hora_saida, status) 
                                VALUES ($1, $2, 'planeada') 
                                RETURNING id, janela_entrega_id, hora_saida, status`;

        const resUpdate = await client.query(updateQuery, [janelaEntregaId, horaSaida]);
        const rota = resUpdate.rows[0];
        const horaLimite = new Date(rota.hora_saida);

        horaLimite.setMinutes(horaLimite.getMinutes() - 30);

        const searchOrders = `UPDATE pedidos_globais
                                SET rota_id = $1,
                                hora_limite = $2,
                                status = 'em_preparacao'
                                WHERE status = 'recebido'
                                    AND canal = 'domicilio'
                                    AND rota_id IS NULL
                                    AND janela_entrega_id = $3
                                    AND data_entrega = $4::date
                                RETURNING id;`

        const pedidosAtualizados = await client.query(searchOrders, [rota.id, horaLimite, janelaEntregaId, rota.hora_saida]);
        const idsPedidos = pedidosAtualizados.rows.map((pedido)=>pedido.id);
        if(idsPedidos.length > 0){
            const updateOrdersRot = `UPDATE encomendas SET status = 'pendente', hora_limite = $1 
                                     WHERE pedido_global_id = ANY($2::int[])
                                     AND status = 'aguarda_rota'
                                     RETURNING id`;
            const resupdateOrdersRot = await client.query(updateOrdersRot, [horaLimite, idsPedidos]);
        }

        await client.query('COMMIT');

        return res.status(201).json({
            sucesso: true,
            mensagem: 'nova rota criada',
            rota: resUpdate.rows[0]
        });

    } catch (erro) {
        if (client) {
            await client.query('ROLLBACK');
        }
        console.error("Error ao criar a rota: ", erro);
        return res.status(500).json({
            sucesso: false,
            mensagem: 'Invalido'
        });
    } finally {
        if (client) {
            client.release();
        }
    }
})

app.get('/api/rotas', async (req, res) => {

    try {
        const querySearchRota = `SELECT * FROM rotas 
                                WHERE status = 'planeada' AND hora_saida > NOW()
                                ORDER BY hora_saida ASC`;

        const resqQuerySearch = await pool.query(querySearchRota);
        return res.status(200).json({
            sucesso: true,
            rotas: resqQuerySearch.rows
        });

    } catch (erro) {
        console.error("Erro ao procurar rotas: ", erro);
        return res.status(500).json({
            sucesso: false,
            mensagem: 'Erro ao abrir rotas'
        });
    }
})

app.get('/api/pedidos-globais/aguardar-rota', async (req, res) => {
    try {
        const pedidosSearch = `SELECT * FROM pedidos_globais 
                               WHERE status = 'recebido' 
                               AND canal = 'domicilio' AND rota_id IS NULL 
                                AND data_entrega IS NOT NULL AND janela_entrega_id IS NOT NULL
                                AND data_entrega >= CURRENT_DATE
                               ORDER BY data_entrega ASC, janela_entrega_id ASC`;

        const resPedidosSearch = await pool.query(pedidosSearch);

        return res.status(200).json({
            sucesso: true,
            pedidos: resPedidosSearch.rows
        });

    } catch (erro) {
        console.error("Erro:", erro);
        return res.status(500).json({
            sucesso: false,
            mensagem: 'Erro qq'
        })
    }
})

app.post('/api/pedidos-globais', async (req, res) => {
    const { nome_cliente, itens, canal,
        permite_substituicao = false, data_entrega,
        janela_entrega_id } = req.body;

    if (canal !== 'domicilio' && canal !== 'qcommerce') {
        return res.status(400).json({
            sucesso: false,
            mensagem: 'Canal Invalido'
        });
    }

    if (canal === 'domicilio' && (!data_entrega || !janela_entrega_id)) {
        return res.status(400).json({
            sucesso: false,
            mensagem: 'data e janela de entrefa sao obrigatorios para domciilios'
        });
    }

    if (!nome_cliente || !Array.isArray(itens) || itens.length === 0) {
        return res.status(400).json({
            sucesso: false,
            mensagem: 'nome do cliente ou itens invalidos'
        });
    }

    const temItemInvalido = itens.some(item => !item || !Number.isInteger(item.produto_id)
        || item.produto_id <= 0 || !Number.isInteger(item.quant)
        || item.quant <= 0
    );
    if (temItemInvalido) {
        return res.status(400).json({
            sucesso: false,
            mensagem: 'Cada item deve ter produto_id e quantidade como inteiros positivos'
        });
    }


    if (typeof permite_substituicao !== 'boolean') {
        return res.status(400).json({
            sucesso: false,
            mensagem: 'A preferência de substituição deve ser verdadeira ou falsa'
        });
    }

    //const numProdDiferentes = new Set(itens.map(item => item.produto_id)).size;
    const produtoIds = [...new Set(itens.map(item => item.produto_id))];
    const numProdDiferentes = produtoIds.length;
    const prazoMin = Math.max(15, 10 + 2 * numProdDiferentes);
    let hora_limite = null;

    if (canal === 'qcommerce') {
        hora_limite = new Date(Date.now() + prazoMin * 60 * 1000);
    }

    let client;

    try {
        client = await pool.connect();
        await client.query('BEGIN');

        const verificarProd = `select id from produtos where id = any($1::int[])`;
        const resvertificaprod = await client.query(verificarProd, [produtoIds]);

        if (resvertificaprod.rowCount !== produtoIds.length) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                sucesso: false,
                mensagem: 'Um ou mais produtos não existem'
            });
        }

        const pedidoQ = `
        INSERT INTO pedidos_globais (nome_cliente, 
                                    canal, 
                                    permite_subtituicao, 
                                    data_entrega, 
                                    janela_entrega_id, 
                                    hora_limite)
        VALUES ($1, $2, $3, $4, $5, $6) 
        RETURNING id;`

        const resPed = await client.query(pedidoQ, [nome_cliente,
            canal,
            permite_substituicao,
            data_entrega ?? null,
            janela_entrega_id ?? null,
            hora_limite
        ]);

        const pedidoGlobalID = resPed.rows[0].id;

        if (canal === 'qcommerce') {

            const procurarPicker = `Select id 
                                    from utilizadores 
                                    where papel = 'picker' 
                                        and canal_atribuido = 'qcommerce'
                                    limit 1`;

            const resProcuraPicker = await client.query(procurarPicker);

            if (resProcuraPicker.rowCount === 0) {
                await client.query('ROLLBACK');
                return res.status(409).json({
                    sucesso: false,
                    mensagem: 'Não existe nenhum picker atribuído ao q-commerce'
                });
            }
            const pickerQCommerceid = resProcuraPicker.rows[0].id;


            const missaoQCommerce = `
                INSERT INTO encomendas (tipo_encomenda, 
                                        status, 
                                        pedido_global_id,
                                        hora_limite, 
                                        picker_id)
                VALUES ('qcommerce', 'atribuida', $1, $2, $3)
                RETURNING id;
            `;

            const resMissaoQCommerce = await client.query(missaoQCommerce, [pedidoGlobalID, hora_limite, pickerQCommerceid]);
            const missaoID = resMissaoQCommerce.rows[0].id;

            for (let item of itens) {
                const itemQ = `INSERT INTO itens_encomenda (encomenda_id, produto_id, quantidade)
                                VALUES ($1, $2, $3)`;
                await client.query(itemQ, [missaoID, item.produto_id, item.quant]);
            }
            await client.query('COMMIT');
            return res.status(201).json({
                sucesso: true,
                mensagem: 'foi criado um pedido no canal qcommerce',
                pedido_id: pedidoGlobalID,
                hora_limite
            });
        }

        let missaoporsetor = {};

        for (let item of itens) {
            const resProduto = await client.query('SELECT setor FROM produtos WHERE id = $1', [item.produto_id]);
            const setor = resProduto.rows[0].setor;

            if (!missaoporsetor[setor]) {
                missaoporsetor[setor] = [];

            }
            missaoporsetor[setor].push(item);
        }
        for (const [setor, listaProd] of Object.entries(missaoporsetor)) {
            const missonQ = `INSERT INTO encomendas (tipo_encomenda, status, pedido_global_id, hora_limite)
                            VALUES ($1, 'aguarda_rota', $2, NULL) RETURNING id`;

            const resMissao = await client.query(missonQ, [setor, pedidoGlobalID]);
            const missoaID = resMissao.rows[0].id;

            for (let prod of listaProd) {
                await client.query('INSERT INTO itens_encomenda (encomenda_id, produto_id, quantidade) VALUES ($1, $2, $3)',
                    [missoaID, prod.produto_id, prod.quant]);
            }
        }

        const searchRota = `SELECT * FROM rotas WHERE status = 'planeada' 
                            AND janela_entrega_id = $1 AND hora_saida::date = $2::date AND hora_saida > NOW()
                            order by hora_saida asc
                            limit 1`;

        const resSearchRota = await client.query(searchRota, [janela_entrega_id, data_entrega]);

        if(resSearchRota.rowCount > 0){
            const rota = resSearchRota.rows[0];
            const horaLimite = new Date(rota.hora_saida);
            horaLimite.setMinutes(horaLimite.getMinutes() - 30);

            const updatePedidoGlobal = `UPDATE pedidos_globais SET rota_id = $1, hora_limite = $2, status = 'em_preparacao' WHERE id = $3`;

            await client.query(updatePedidoGlobal, [rota.id, horaLimite, pedidoGlobalID]);

            const updateMission = `UPDATE encomendas SET status = 'pendente', hora_limite = $1 
                                    WHERE pedido_global_id = $2 AND status = 'aguarda_rota'
                                    RETURNING id`;
            await client.query(updateMission, [horaLimite, pedidoGlobalID]);
        }

        await client.query('COMMIT');

        res.json({
            sucesso: true,
            mensagem: `pedido de ${nome_cliente} processado! Criadas missoes para: ${Object.keys(missaoporsetor).join(' , ')}`
        });

    } catch (erro) {
        if (client) {
            await client.query('ROLLBACK');
        }
        console.error("Errp ao processar pedido: ", erro);
        res.status(500).json({ erro: "erro interno no servidor" });
    }
    finally {
        if (client) {
            client.release();
        }
    }
});

app.listen(PORT, () => {
    console.log(`SUCESSO smartpicker a correr em http://localhost:${PORT}`);
});