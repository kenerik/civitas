"""Civitas local peer map. No listening socket or active probes."""
import concurrent.futures
import ipaddress
import json
import os
from pathlib import Path
import re
import socket
import subprocess
import threading
import time
import maxminddb

home = Path.home()
state = home / 'civitas-private'
geo = maxminddb.open_database(str(home / 'leios-testnet/peer-observatory/data/dbip-city-ipv4.mmdb'))
cache = state / 'map-index.json'
snapshot = state / 'map-live.json'
os.umask(0o077)


def save(path, value):
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(value, allow_nan=False, separators=(',', ':')))
    tmp.replace(path)


def resolve(domain):
    try:
        return {r[4][0] for r in socket.getaddrinfo(domain + '.', None, type=socket.SOCK_STREAM)}
    except OSError:
        return set()


def build(lines):
    index, hosts = {}, {}
    def add(ip, port, key, label):
        addr = ipaddress.ip_address(ip)
        if addr.is_global:
            index.setdefault(f'{addr}/{port}', {})[key] = label
    for line in lines:
        if not line.startswith('['):
            continue
        key, ipv4, ipv6, domain, port, ticker, name = json.loads(line)
        if not port:
            continue
        label = (name or '') + (' [' + ticker + ']' if ticker else '')
        label = re.sub(r'[\x00-\x1f\u202a-\u202e\u2066-\u2069]', '', label)[:120]
        for ip in (ipv4, ipv6):
            if ip:
                add(ip, port, key, label)
        domain = (domain or '').lower().rstrip('.')
        if re.fullmatch(r'[a-z0-9-]+(?:\.[a-z0-9-]+)+', domain) and len(domain) <= 253:
            hosts.setdefault(domain, []).append((port, key, label))
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        for host, ips in zip(hosts, pool.map(resolve, hosts)):
            for ip in ips:
                for args in hosts[host]:
                    add(ip, *args)
    if not index:
        raise ValueError('Empty relay index')
    save(cache, {'time': int(time.time()), 'index': index})


def update():
    while True:
        try:
            lines = subprocess.check_output(
                ['/usr/bin/psql', '-XAtw', '-h', '127.0.0.1', '-U', 'civitas_ro',
                 '-d', 'mvg_mainnet', '-c', 'select relay from civitas.map_relays'],
                timeout=60, text=True).splitlines()
            build(lines)
            time.sleep(21600)
        except Exception as exc:
            print('Relay refresh failed:', type(exc).__name__, flush=True)
            time.sleep(900)


def measure():
    now = int(time.time())
    saved = json.loads(cache.read_text()) if cache.exists() else {}
    index = saved.get('index', {}) if now - saved.get('time', 0) < 86400 else {}
    out = subprocess.check_output(['/usr/bin/ss','-ntHipO','state','established'], text=True, timeout=8)
    processes, rows = {}, []
    for line in out.splitlines():
        match = re.search(r'"cardano-node",pid=(\d+)', line)
        if not match:
            continue
        pid = match[1]
        if pid not in processes:
            try:
                cg = Path('/proc', pid, 'cgroup').read_text()
            except OSError:
                continue
            processes[pid] = next((name for unit, name in [('cardano-node.service','Mainnet'),
                ('cardano-preview.service','Preview'),('cardano-leios-','Leios')] if '/'+unit in cg), None)
        net = processes[pid]
        addr, port = line.split()[3].rsplit(':',1)
        ip = ipaddress.ip_address(addr.strip('[]'))
        if not net or not ip.is_global:
            continue
        loc = geo.get(str(ip)) or {} if ip.version == 4 else {}
        rtt = re.search(r' rtt:([\d.]+)', line)
        labels = index.get(f'{ip}/{port}', {}) if net == 'Mainnet' else {}
        rows.append([net, loc.get('country_code','ZZ'), loc.get('city') or '?',
                     loc.get('longitude'), loc.get('latitude'), float(rtt[1]) if rtt else None,
                     sorted(labels.values())])
    rows.sort(key=lambda r:(r[2],r[0],r[6]))
    count = 0
    for row in rows:
        if row[6]:
            count += 1
        row.append(count if row[6] else 0)
    save(snapshot, {'time': now, 'relayTime': saved.get('time') if index else None, 'rows': rows})


if __name__ == '__main__':
    threading.Thread(target=update, daemon=True).start()
    while True:
        measure()
        time.sleep(15)
