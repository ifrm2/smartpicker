--
-- PostgreSQL database dump
--

-- Dumped from database version 14.15 (Homebrew)
-- Dumped by pg_dump version 14.15 (Homebrew)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: atribuicoes_turno; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.atribuicoes_turno (
    id integer NOT NULL,
    picker_id integer NOT NULL,
    inicio timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fim timestamp without time zone,
    atribuido_por_id integer NOT NULL,
    CONSTRAINT atribuicoes_turno_check CHECK (((fim IS NULL) OR (fim > inicio)))
);


--
-- Name: atribuicoes_turno_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.atribuicoes_turno_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: atribuicoes_turno_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.atribuicoes_turno_id_seq OWNED BY public.atribuicoes_turno.id;


--
-- Name: encomendas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.encomendas (
    id integer NOT NULL,
    hora_limite timestamp without time zone,
    tipo_encomenda character varying(50),
    status character varying(20) DEFAULT 'pendente'::character varying,
    picker_id integer,
    pedido_global_id integer
);


--
-- Name: encomendas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.encomendas_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: encomendas_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.encomendas_id_seq OWNED BY public.encomendas.id;


--
-- Name: itens_encomenda; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.itens_encomenda (
    id integer NOT NULL,
    encomenda_id integer,
    produto_id integer,
    quantidade integer
);


--
-- Name: itens_encomenda_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.itens_encomenda_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: itens_encomenda_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.itens_encomenda_id_seq OWNED BY public.itens_encomenda.id;


--
-- Name: janelas_entrega; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.janelas_entrega (
    id integer NOT NULL,
    nome character varying(20) NOT NULL,
    hora_inicio time without time zone NOT NULL,
    hora_fim time without time zone NOT NULL,
    ativa boolean DEFAULT true NOT NULL,
    CONSTRAINT janelas_entrega_horarios_check CHECK ((hora_fim > hora_inicio))
);


--
-- Name: janelas_entrega_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.janelas_entrega_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: janelas_entrega_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.janelas_entrega_id_seq OWNED BY public.janelas_entrega.id;


--
-- Name: localizacoes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.localizacoes (
    id integer NOT NULL,
    produto_id integer,
    corredor character varying(10),
    prateleira integer
);


--
-- Name: localizacoes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.localizacoes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: localizacoes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.localizacoes_id_seq OWNED BY public.localizacoes.id;


--
-- Name: pedidos_globais; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pedidos_globais (
    id integer NOT NULL,
    nome_cliente character varying(100),
    data_pedido timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    status character varying(50) DEFAULT 'recebido'::character varying,
    canal character varying(20) NOT NULL,
    permite_subtituicao boolean DEFAULT false NOT NULL,
    hora_limite timestamp without time zone,
    data_entrega date,
    janela_entrega_id integer,
    rota_id integer,
    CONSTRAINT pedidos_globais_canal_check CHECK (((canal)::text = ANY ((ARRAY['qcommerce'::character varying, 'domicilio'::character varying])::text[])))
);


--
-- Name: pedidos_globais_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.pedidos_globais_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: pedidos_globais_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.pedidos_globais_id_seq OWNED BY public.pedidos_globais.id;


--
-- Name: produtos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.produtos (
    id integer NOT NULL,
    ean character varying(13),
    nome character varying(255),
    foto_url character varying(255),
    setor character varying(50)
);


--
-- Name: produtos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.produtos_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: produtos_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.produtos_id_seq OWNED BY public.produtos.id;


--
-- Name: rotas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rotas (
    id integer NOT NULL,
    janela_entrega_id integer NOT NULL,
    hora_saida timestamp without time zone NOT NULL,
    status character varying(20) DEFAULT 'planeada'::character varying NOT NULL,
    CONSTRAINT rotas_status_check CHECK (((status)::text = ANY ((ARRAY['planeada'::character varying, 'em_preparacao'::character varying, 'em_rota'::character varying, 'concluida'::character varying, 'cancelada'::character varying])::text[])))
);


--
-- Name: rotas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.rotas_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: rotas_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.rotas_id_seq OWNED BY public.rotas.id;


--
-- Name: utilizadores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.utilizadores (
    id integer NOT NULL,
    nome character varying(100),
    email character varying(100),
    password_hash character varying(255),
    papel character varying(20) NOT NULL,
    canal_atribuido character varying(20),
    CONSTRAINT utilizadores_canal_atribuido_check CHECK (((canal_atribuido)::text = ANY ((ARRAY['domicilio'::character varying, 'qcommerce'::character varying])::text[]))),
    CONSTRAINT utilizadores_papel_check CHECK (((papel)::text = ANY ((ARRAY['admin'::character varying, 'picker'::character varying])::text[])))
);


--
-- Name: utilizadores_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.utilizadores_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: utilizadores_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.utilizadores_id_seq OWNED BY public.utilizadores.id;


--
-- Name: atribuicoes_turno id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.atribuicoes_turno ALTER COLUMN id SET DEFAULT nextval('public.atribuicoes_turno_id_seq'::regclass);


--
-- Name: encomendas id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.encomendas ALTER COLUMN id SET DEFAULT nextval('public.encomendas_id_seq'::regclass);


--
-- Name: itens_encomenda id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.itens_encomenda ALTER COLUMN id SET DEFAULT nextval('public.itens_encomenda_id_seq'::regclass);


--
-- Name: janelas_entrega id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.janelas_entrega ALTER COLUMN id SET DEFAULT nextval('public.janelas_entrega_id_seq'::regclass);


--
-- Name: localizacoes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.localizacoes ALTER COLUMN id SET DEFAULT nextval('public.localizacoes_id_seq'::regclass);


--
-- Name: pedidos_globais id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pedidos_globais ALTER COLUMN id SET DEFAULT nextval('public.pedidos_globais_id_seq'::regclass);


--
-- Name: produtos id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.produtos ALTER COLUMN id SET DEFAULT nextval('public.produtos_id_seq'::regclass);


--
-- Name: rotas id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rotas ALTER COLUMN id SET DEFAULT nextval('public.rotas_id_seq'::regclass);


--
-- Name: utilizadores id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.utilizadores ALTER COLUMN id SET DEFAULT nextval('public.utilizadores_id_seq'::regclass);


--
-- Name: atribuicoes_turno atribuicoes_turno_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.atribuicoes_turno
    ADD CONSTRAINT atribuicoes_turno_pkey PRIMARY KEY (id);


--
-- Name: encomendas encomendas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.encomendas
    ADD CONSTRAINT encomendas_pkey PRIMARY KEY (id);


--
-- Name: itens_encomenda itens_encomenda_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.itens_encomenda
    ADD CONSTRAINT itens_encomenda_pkey PRIMARY KEY (id);


--
-- Name: janelas_entrega janelas_entrega_nome_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.janelas_entrega
    ADD CONSTRAINT janelas_entrega_nome_unique UNIQUE (nome);


--
-- Name: janelas_entrega janelas_entrega_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.janelas_entrega
    ADD CONSTRAINT janelas_entrega_pkey PRIMARY KEY (id);


--
-- Name: localizacoes localizacoes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.localizacoes
    ADD CONSTRAINT localizacoes_pkey PRIMARY KEY (id);


--
-- Name: pedidos_globais pedidos_globais_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pedidos_globais
    ADD CONSTRAINT pedidos_globais_pkey PRIMARY KEY (id);


--
-- Name: produtos produtos_ean_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.produtos
    ADD CONSTRAINT produtos_ean_key UNIQUE (ean);


--
-- Name: produtos produtos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.produtos
    ADD CONSTRAINT produtos_pkey PRIMARY KEY (id);


--
-- Name: rotas rotas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rotas
    ADD CONSTRAINT rotas_pkey PRIMARY KEY (id);


--
-- Name: utilizadores utilizadores_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.utilizadores
    ADD CONSTRAINT utilizadores_email_key UNIQUE (email);


--
-- Name: utilizadores utilizadores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.utilizadores
    ADD CONSTRAINT utilizadores_pkey PRIMARY KEY (id);


--
-- Name: atribuicoes_turno atribuicoes_turno_atribuido_por_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.atribuicoes_turno
    ADD CONSTRAINT atribuicoes_turno_atribuido_por_id_fkey FOREIGN KEY (atribuido_por_id) REFERENCES public.utilizadores(id);


--
-- Name: atribuicoes_turno atribuicoes_turno_picker_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.atribuicoes_turno
    ADD CONSTRAINT atribuicoes_turno_picker_id_fkey FOREIGN KEY (picker_id) REFERENCES public.utilizadores(id);


--
-- Name: encomendas encomendas_pedido_global_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.encomendas
    ADD CONSTRAINT encomendas_pedido_global_id_fkey FOREIGN KEY (pedido_global_id) REFERENCES public.pedidos_globais(id);


--
-- Name: encomendas encomendas_picker_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.encomendas
    ADD CONSTRAINT encomendas_picker_id_fkey FOREIGN KEY (picker_id) REFERENCES public.utilizadores(id);


--
-- Name: itens_encomenda itens_encomenda_encomenda_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.itens_encomenda
    ADD CONSTRAINT itens_encomenda_encomenda_id_fkey FOREIGN KEY (encomenda_id) REFERENCES public.encomendas(id);


--
-- Name: itens_encomenda itens_encomenda_produto_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.itens_encomenda
    ADD CONSTRAINT itens_encomenda_produto_id_fkey FOREIGN KEY (produto_id) REFERENCES public.produtos(id);


--
-- Name: localizacoes localizacoes_produto_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.localizacoes
    ADD CONSTRAINT localizacoes_produto_id_fkey FOREIGN KEY (produto_id) REFERENCES public.produtos(id);


--
-- Name: pedidos_globais pedidos_globais_janela_entrega_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pedidos_globais
    ADD CONSTRAINT pedidos_globais_janela_entrega_id_fkey FOREIGN KEY (janela_entrega_id) REFERENCES public.janelas_entrega(id);


--
-- Name: pedidos_globais pedidos_globais_rota_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pedidos_globais
    ADD CONSTRAINT pedidos_globais_rota_id_fkey FOREIGN KEY (rota_id) REFERENCES public.rotas(id);


--
-- Name: rotas rotas_janela_entrega_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rotas
    ADD CONSTRAINT rotas_janela_entrega_id_fkey FOREIGN KEY (janela_entrega_id) REFERENCES public.janelas_entrega(id);


--
-- PostgreSQL database dump complete
--

