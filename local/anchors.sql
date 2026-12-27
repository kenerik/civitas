BEGIN;
CREATE OR REPLACE VIEW civitas.anchor_content AS
SELECT encode(v.hash,'hex') h,v.bytes FROM public.off_chain_vote_data v
JOIN public.voting_anchor a ON a.id=v.voting_anchor_id AND a.data_hash=v.hash
WHERE octet_length(v.bytes) BETWEEN 1 AND 2097152 AND
(EXISTS(SELECT 1 FROM public.gov_action_proposal g WHERE g.voting_anchor_id=a.id)
 OR EXISTS(SELECT 1 FROM public.voting_procedure p WHERE p.voting_anchor_id=a.id AND p.invalid IS NULL));
GRANT SELECT ON civitas.anchor_content TO civitas_ro;
COMMIT;
