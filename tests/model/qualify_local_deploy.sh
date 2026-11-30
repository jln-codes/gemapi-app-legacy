#!/bin/bash
set -eu
for key in ${!PG@}; do unset "$key"; done
cd "$(dirname "$0")/../.."
mode=${1:?socket ou tcp}
case "$mode" in socket|tcp) ;; *) exit 2 ;; esac
scratch=$(mktemp -d /tmp/gemapi02.XXXXXX)
clone="$scratch/clone"
bin=$(pg_config --bindir)
data="$scratch/data"
sock="$scratch/socket"
dbport=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0));print(s.getsockname()[1])')
export PG_CLUSTER_CONF_ROOT="$scratch/etc"
mkdir -p "$PG_CLUSTER_CONF_ROOT/16" "$sock"
chmod 755 "$sock"
if [ "$mode" = tcp ]; then chmod 700 "$sock"; fi
git clone -q --local . "$clone"
# Inclure les sources de la candidate lors d’une recette avant commit.
cp scripts/{install-demo.sh,install_demo.py,local_postgres.py,demo_runtime.py} "$clone/scripts/"
cp docker/compose.demo-*.yaml "$clone/docker/"
cp demo/data/import_demo.py "$clone/demo/data/"
cd "$clone"
"$bin/initdb" -D "$data" --auth-local=peer --auth-host=scram-sha-256 --encoding=UTF8 --no-locale >/dev/null
ln -s "$data" "$PG_CLUSTER_CONF_ROOT/16/business"
cat >> "$data/postgresql.conf" <<CONF
data_directory='$data'
unix_socket_directories='$sock'
port=$dbport
listen_addresses=''
CONF
cleanup(){
    status=$?
    if [ -e .gemapi-demo/compose.env ]; then docker compose --env-file .gemapi-demo/compose.env down -v >/dev/null || :; fi
    if [ -e .gemapi-demo/native/data/postmaster.pid ]; then "$bin/pg_ctl" -D .gemapi-demo/native/data -m fast -w stop; fi
    "$bin/pg_ctl" -D "$data" -m fast -w stop
    if [ "$status" -eq 0 ]; then rm -rf -- "$scratch"; fi
    echo "Recette $mode, statut $status"
}
"$bin/pg_ctl" -D "$data" -l "$scratch/pg.log" -w start
trap cleanup EXIT
psqlq=(psql -h "$sock" -p "$dbport" -XqAtw -v ON_ERROR_STOP=1)
"${psqlq[@]}" -d postgres -c 'CREATE DATABASE exploitation'
"${psqlq[@]}" -d exploitation -c "CREATE ROLE cartographe; CREATE TABLE public.temoin(id integer); INSERT INTO public.temoin VALUES (42); GRANT SELECT ON public.temoin TO cartographe"
snapshot() {
    "${psqlq[@]}" -d exploitation -c "SELECT id,has_table_privilege('cartographe','public.temoin','SELECT'),pg_postmaster_start_time() FROM public.temoin"
    sha256sum "$data/postgresql.conf" "$data/pg_ident.conf"
}
coproc CLIENT { "${psqlq[@]}" -d exploitation; }
client_pid() {
    echo 'SELECT pg_backend_pid();' >&"${CLIENT[1]}"
    read -r -t 10 -u "${CLIENT[0]}" pid
}
client_pid
initial_pid=$pid
before=$(snapshot)
hba=$(sha256sum "$data/pg_hba.conf")
if [ "$mode" = socket ]; then
    bash scripts/install-demo.sh <<<oui
else
    bash scripts/install-demo.sh --cluster 16/business --approve-local --web-port 18684
fi
python3 -c 'import json,sys; assert json.load(open(".gemapi-demo/local.json"))["transport"]==sys.argv[1]' "$mode"
[ "$before" = "$(snapshot)" ]
bash scripts/install-demo.sh
if [ "$mode" = socket ]; then
    cp "$data/pg_hba.conf" "$scratch/installed.hba"
    echo '# Modification tierce à préserver' >> "$data/pg_hba.conf"
    conflict=$(sha256sum "$data/pg_hba.conf")
    if bash scripts/install-demo.sh --rollback-local --approve-local; then exit 1; fi
    [ "$conflict" = "$(sha256sum "$data/pg_hba.conf")" ]
    cp "$scratch/installed.hba" "$data/pg_hba.conf"
fi
bash scripts/install-demo.sh --rollback-local --approve-local
[ "$before" = "$(snapshot)" ]
[ "$hba" = "$(sha256sum "$data/pg_hba.conf")" ]
client_pid
[ "$initial_pid" = "$pid" ]
echo '\q' >&"${CLIENT[1]}"
echo "Service tiers, droits, témoin et HBA restauré vérifiés."
