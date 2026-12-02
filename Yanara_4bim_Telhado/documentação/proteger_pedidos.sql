-- Faça backup antes. Execute somente este arquivo no banco atual.
-- Preserva todos os registros, inclusive pedidos antigos cujo cliente já é NULL.
BEGIN;
DO $$
DECLARE restricao record;
BEGIN
    FOR restricao IN
        SELECT conname FROM pg_constraint
        WHERE contype = 'f' AND conrelid = 'public.pedido'::regclass
          AND confrelid = 'public.cliente'::regclass
          AND conkey = ARRAY[(SELECT attnum FROM pg_attribute
                             WHERE attrelid = 'public.pedido'::regclass
                               AND attname = 'id_cliente')]::smallint[]
    LOOP
        EXECUTE format('ALTER TABLE public.pedido DROP CONSTRAINT %I', restricao.conname);
    END LOOP;
END $$;
ALTER TABLE public.pedido ADD CONSTRAINT pedido_cliente_restrict_fk
    FOREIGN KEY (id_cliente) REFERENCES public.cliente(id_cliente) ON DELETE RESTRICT;
COMMIT;

-- Diagnóstico somente de leitura: pedidos antigos que perderam o vínculo.
SELECT id_pedido, data_hora, valor_total FROM public.pedido WHERE id_cliente IS NULL;
