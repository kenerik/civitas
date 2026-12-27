BEGIN;
CREATE ROLE civitas_ro LOGIN;
ALTER ROLE civitas_ro SET default_transaction_read_only=on;
ALTER ROLE civitas_ro SET statement_timeout='45s';
CREATE SCHEMA civitas;
CREATE VIEW civitas.actions AS
 SELECT g.id,encode(t.hash,'hex') tx,g.index idx,g.type::text kind,b.epoch_no epoch,extract(epoch from b.time)::bigint ts,g.expiration,g.ratified_epoch,g.enacted_epoch,g.dropped_epoch,g.expired_epoch,g.deposit/1e6 ada,a.url,encode(a.data_hash,'hex') hash,g.description
 FROM public.gov_action_proposal g JOIN public.tx t ON t.id=g.tx_id JOIN public.block b ON b.id=t.block_id LEFT JOIN public.voting_anchor a ON a.id=g.voting_anchor_id WHERE t.valid_contract;
CREATE VIEW civitas.votes AS
 SELECT v.gov_action_proposal_id proposal,v.voter_role::text role,coalesce(h.view,p.view,encode(c.raw,'hex')) voter,v.vote::text choice,encode(t.hash,'hex') tx,extract(epoch from b.time)::bigint ts,b.epoch_no epoch,a.url,encode(a.data_hash,'hex') hash,v.id
 FROM public.voting_procedure v JOIN LATERAL (SELECT block_id,hash FROM public.tx WHERE id=v.tx_id AND valid_contract OFFSET 0) t ON true JOIN public.block b ON b.id=t.block_id
 LEFT JOIN public.drep_hash h ON h.id=v.drep_voter LEFT JOIN public.pool_hash p ON p.id=v.pool_voter LEFT JOIN public.committee_hash c ON c.id=v.committee_voter LEFT JOIN public.voting_anchor a ON a.id=v.voting_anchor_id WHERE v.invalid IS NULL;
CREATE VIEW civitas.dreps AS
 SELECT DISTINCT ON(h.id) h.view credential,h.has_script,r.deposit>0 registered,b.epoch_no epoch FROM public.drep_registration r JOIN public.drep_hash h ON h.id=r.drep_hash_id JOIN public.tx t ON t.id=r.tx_id JOIN public.block b ON b.id=t.block_id WHERE r.deposit is not null and t.valid_contract ORDER BY h.id,b.slot_no DESC,t.block_index DESC,r.cert_index DESC;
CREATE VIEW civitas.tip AS SELECT block_no,epoch_no,slot_no,time FROM public.block ORDER BY id DESC LIMIT 1;
CREATE VIEW civitas.pools AS SELECT p.view credential,sum(e.amount)/1e6 ada,e.epoch_no epoch FROM public.epoch_stake e JOIN public.pool_hash p ON p.id=e.pool_id WHERE e.epoch_no=(SELECT epoch_no FROM civitas.tip) GROUP BY 1,3;
GRANT USAGE ON SCHEMA civitas,mvg_report TO civitas_ro;
GRANT SELECT ON ALL TABLES IN SCHEMA civitas TO civitas_ro;
GRANT SELECT ON mvg_report.observations,mvg_report.power,mvg_report.ada_distribution,mvg_report.cc_details,mvg_report.drep_history TO civitas_ro;
COMMIT;
BEGIN;
CREATE VIEW civitas.names AS
WITH cert AS MATERIALIZED (
 SELECT h.view credential,r.voting_anchor_id anchor,r.deposit,row_number() over(partition by h.id order by r.tx_id desc,r.cert_index desc) seq
 FROM public.drep_registration r JOIN public.drep_hash h ON h.id=r.drep_hash_id JOIN public.tx t ON t.id=r.tx_id WHERE t.valid_contract
), names AS (
 SELECT DISTINCT ON(c.credential) c.credential,coalesce(nullif(trim(d.given_name),''),nullif(trim(v.json::jsonb#>>'{body,givenName,@value}'),''),nullif(trim(v.json::jsonb#>>'{body,givenName}'),'')) AS name,c.seq>1 AS historical
 FROM cert c JOIN public.voting_anchor a ON a.id=c.anchor JOIN public.off_chain_vote_data v ON v.voting_anchor_id=a.id AND v.hash=a.data_hash LEFT JOIN public.off_chain_vote_drep_data d ON d.off_chain_vote_data_id=v.id
 WHERE v.is_valid IS NOT FALSE AND (c.deposit IS NULL OR c.deposit>0) AND (nullif(trim(d.given_name),'') IS NOT NULL OR v.json::jsonb#>>'{body,givenName}' IS NOT NULL)
 ORDER BY c.credential,c.seq,v.id DESC)
SELECT 'DRep'::text role,credential,left(name,120) name,historical FROM names
UNION ALL SELECT 'SPO',credential,name,false FROM (SELECT DISTINCT ON(p.id) p.view credential,left(o.ticker_name,32) name FROM public.pool_hash p JOIN public.off_chain_pool_data o ON o.pool_id=p.id ORDER BY p.id,o.pmr_id DESC,o.id DESC) s
UNION ALL SELECT 'Action',g.id::text,left(d.title,240),false FROM public.gov_action_proposal g JOIN public.voting_anchor a ON a.id=g.voting_anchor_id JOIN public.off_chain_vote_data v ON v.voting_anchor_id=a.id AND v.hash=a.data_hash JOIN public.off_chain_vote_gov_action_data d ON d.off_chain_vote_data_id=v.id WHERE v.is_valid IS NOT FALSE;
GRANT SELECT ON civitas.names TO civitas_ro;
COMMIT;
