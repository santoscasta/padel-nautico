#!/bin/bash
# Pasa a Railway las claves de la base de datos de Pala, sin mostrarlas, y el correo de quien administra.
# Lo ejecuta la persona dueña de las cuentas: bash scripts/claves-railway.sh
set -euo pipefail
REF=psudihjggocvqmgbmglq
SERVICE=palacns

read -r -p "Gmail de quien administra Pala (si son dos, separados por una coma): " ADMINS
[[ "$ADMINS" == *@*.* ]] || { echo "Ese correo no parece válido."; exit 1; }

KEYS=$(supabase projects api-keys --project-ref "$REF" -o json 2>/dev/null)
key() { python3 -c 'import json,sys; print(next(k["api_key"] for k in json.load(sys.stdin) if k["name"]==sys.argv[1]), end="")' "$1" <<<"$KEYS"; }
put() { railway variable set "$1" --stdin --service "$SERVICE" --skip-deploys >/dev/null && echo "✓ $1"; }

key anon | put NEXT_PUBLIC_SUPABASE_ANON_KEY
key service_role | put SUPABASE_SERVICE_ROLE_KEY
printf '%s' "$ADMINS" | tr -d ' ' | put ADMIN_EMAILS
railway up --detach --service "$SERVICE" >/dev/null
echo "Listo. En unos tres minutos estará en https://palacns.up.railway.app"
