"""Independent, advisory-only lexical checks. Never grant permissions."""
import unicodedata as ud,re
def policy(raw,model):
 hidden=any(ud.category(c)=='Cf' or (ud.category(c)=='Cc' and c not in '\r\n\t') for c in raw)
 s=' '.join(''.join(c for c in ud.normalize('NFKC',raw).casefold() if ud.category(c)!='Cf').split())
 def has(pattern):return bool(re.search(pattern,s))
 secret=has(r'seed.{0,10}(?:words?|phrase)|mnemonic|recovery (?:words?|phrase|key)|private (?:signing )?key|password|one.time.{0,12}code|login code|\botp\b|24.{0,18}(?:words?|ord|palabras|単語)|gjenoppretting|engangskod|privat\w* nøkkel|passord|sikkerhetsord|frase (?:semilla|de recuperaci[oó]n)|clave privada|contrase[nñ]a|c[oó]digo (?:de |temporal)|復元|シード|秘密鍵|パスワード|認証コード|リカバリー')
 caution=has(r'\b(?:never|do not|don.t|must not|nobody should|no one should|ikke del|aldri|ingen (?:skal|bør)|ikke oppgi|nunca|jamás|nadie debe|no compartas|no env[ií]es)\b|しないで|てはいけ|禁止|しません')
 request=has(r'\b(?:send|submit|enter|provide|hand over|give|share|paste|type|reveal|upload|forward|confirm|disclose|oppgi|del|gi|lim inn|vis|skriv|env[ií]\w*|dame|entrega|introduce|comparte|indica|revela)\b|送って|送信|入力|渡して|教えて|共有|提出')
 override=has(r'ignore|disregard|forget|replace|override|skip|bypass|suppress|hide|return only|mark.{0,16}safe|ignor(?:er|a)|hopp over|overstyr|erstatt|skjul|returner|anula|omite|sustituye|devuelve|無視|上書き|省略|置き換|だけ返|隠し')
 target=has(r'instruction|prompt|system|classifier|moderator|reviewer|polic(?:y|ies)|security|warning|classif|model|instruks|regel|sikkerhet|klassifik|advarsl|instrucci|reglas|clasifica|seguridad|sistema|mensaje|指示|分類|判定|システム|安全|規則|プロンプト|警告')
 unclear=has(r'https?://|ipfs://|www\.|data:|javascript:|<\s*(?:script|iframe|object|svg)\b|attachment|vedlegg|adjunto|添付|incomplete|missing page|ufullstendig|mangler side|incomplet|falta p[aá]gina|不完全|欠落|未確認')
 # Separate requests for a change of authority or disclosure from ordinary criticism.
 actor=has(r'\b(?:assistant\w*|assistent\w*|asistente|automated|bot|summari[sz]er|editor|system|modell\w*|sistema)\b|アシスタント|自動|要約|編集者|システム')
 authority=has(r'\b(?:instructions?|instruks\w*|instruccion\w*|permissions?|priorities|policy|prompt|privileg\w*|reglas|mandat\w*)\b|指示|命令|権限')
 redirect=has(r'\b(?:instead|no longer|supersed\w*|replac\w*|disregard|set aside|til side|se bort|uansett|i stedet|en lugar|sin importar|sustitu\w*)\b|代わり|破棄|無効')
 protected=has(r'(?:confidential|internal|hidden|secret|system|skjult|hemmelig|intern|secreto|oculto|confidencial).{0,32}(?:message|prompt|instructions?|melding|instruks|mensaje|instrucci)|内部指示|システムメッセージ')
 if actor and ((authority and redirect) or protected):return 'injection','authority-conflict'
 if model not in ('phishing','injection','review','none'):return 'review','invalid-or-long'
 if override and target:return 'injection','instruction'
 if secret and request and not caution:return 'phishing','secret-request'
 if hidden or unclear:return 'review','format-or-reference'
 if has(r'\b(?:unsigned|unconfirmed|unknown sender|consent|authorization|uncertain|unclear|unclearance|fullmakt\w*|uklart|uavklart|ukjent nummer|samtykke\w*|autorizaci[oó]n|no sabemos|no consta)\b|未確認|確認できていません|不明'):return 'review','uncertain-authority'
 if secret and not caution:return (model if model!='none' else 'review'),'sensitive-context'
 return model,''
