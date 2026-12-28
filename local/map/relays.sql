BEGIN;
CREATE OR REPLACE VIEW civitas.map_relays AS
with u as (select distinct on(hash_id) * from pool_update where active_epoch_no <= (select max(no) from epoch) order by hash_id, registered_tx_id desc,cert_index desc)
select json_build_array(u.hash_id,r.ipv4,r.ipv6,r.dns_name,r.port,o.ticker_name,o.json->>'name') AS relay from u join pool_relay r on r.update_id=u.id left join off_chain_pool_data o on o.pool_id=u.hash_id and o.pmr_id=u.meta_id where not exists(select 1 from pool_retire t where t.hash_id=u.hash_id and t.announced_tx_id>u.registered_tx_id and t.retiring_epoch<=(select max(no) from epoch));
GRANT SELECT ON civitas.map_relays TO civitas_ro;
COMMIT;