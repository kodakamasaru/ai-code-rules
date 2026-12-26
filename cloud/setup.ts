import { execFileSync } from 'node:child_process';

const GIT_FROM = 'http://ppa.launchpad.net/git-core/ppa/ubuntu'; // https://launchpad.net/~git-core/+archive/ubuntu/ppa
const GIT_KEY = 'F911AB184317630C59970973E363C90F8F1B6217';
const NODE = 'v26.15.1';
const NODE_SHA256 = '382e7f8a496c242fcfa2063d23d7904cb5b0629a6cb059e26548f047511e41ae'; // https://nodejs.org/dist/v26.15.1/SHASUMS256.txt

const NEW_GIT = `
curl -fsSL 'https://keyserver.ubuntu.com/pks/lookup?op=get&search=0x${GIT_KEY}' -o /etc/apt/keyrings/git-core.asc
echo 'deb [signed-by=/etc/apt/keyrings/git-core.asc] ${GIT_FROM} noble main' > /etc/apt/sources.list.d/git-core.list
apt-get update
apt-get install -y git
git --version`;

const NEW_NODE = `
curl -fsSL https://nodejs.org/dist/${NODE}/node-${NODE}-linux-x64.tar.xz -o /tmp/node.tar.xz
echo '${NODE_SHA256}  /tmp/node.tar.xz' | sha256sum -c
tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1 --wildcards '*/bin/*' '*/lib/*'
rm /tmp/node.tar.xz
/usr/local/bin/node --version`;

for (const steps of [NEW_GIT, NEW_NODE]) execFileSync('bash', ['-euc', steps], { stdio: 'inherit' });
