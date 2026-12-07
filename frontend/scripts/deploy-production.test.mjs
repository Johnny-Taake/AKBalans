import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';

for (const failHealth of [false, true]) test(`offline deployment ${failHealth ? 'rolls back failed health checks' : 'installs uploaded source and records success'}`, () => {
  const root = mkdtempSync(join(tmpdir(), 'akbalans-deploy-test-'));
  const repo = join(root, 'repo'), bin = join(root, 'bin'), log = join(root, 'commands');
  mkdirSync(repo); mkdirSync(bin);
  const git = (...args) => {
    const result = spawnSync('git', ['-c','user.name=Test','-c','user.email=test@example.invalid','-c','commit.gpgsign=false', ...args], {cwd:repo, encoding:'utf8'});
    assert.equal(result.status, 0, result.stderr); return result.stdout.trim();
  };
  git('init','-q');
  writeFileSync(join(repo, 'docker-compose.yaml'), 'services: {}\n');
  git('add','.'); git('commit','-qm','previous');
  const previous = git('rev-parse','HEAD');
  git('update-ref','refs/deploy/production',previous);
  writeFileSync(join(repo,'change'), 'new release');
  git('add','.'); git('commit','-qm','release');
  const revision = git('rev-parse','HEAD');
  const release = join(repo,'.deploy-input',revision); mkdirSync(release,{recursive:true});
  git('bundle','create',join(release,'source.bundle'),'HEAD',`^${previous}`);
  git('checkout','--detach',previous);
  writeFileSync(join(release,'frontend.tar.gz'), gzipSync('test image'));
  writeFileSync(join(bin,'docker'), `#!/bin/bash\necho "$*" >> "$COMMAND_LOG"\nif [ "$1 $2" = 'image inspect' ]; then echo sha256:previous; fi\nif [ "$1" = load ]; then cat >/dev/null; fi\n`,{mode:0o755});
  writeFileSync(join(bin,'curl'), `#!/bin/bash\nif [ "$FAIL_HEALTH" = true ]; then exit 22; fi\ncase "$*" in *deploy-nonexistent*) printf 404;; esac\n`,{mode:0o755});
  writeFileSync(join(bin,'sleep'), '#!/bin/bash\nexit 0\n',{mode:0o755});
  const script = readFileSync(new URL('./deploy-production.sh',import.meta.url),'utf8')
    .replaceAll('/opt/ak_b_web',repo).replace('/var/lock/akbalans-deploy.lock',join(root,'lock'));
  const result = spawnSync('bash',['-c',script,'deploy',revision], {cwd:repo,encoding:'utf8',env:{...process.env,PATH:`${bin}:${process.env.PATH}`,COMMAND_LOG:log,FAIL_HEALTH:String(failHealth)}});
  assert.equal(result.status, failHealth ? 1 : 0, result.stderr);
  assert.equal(git('rev-parse','refs/deploy/production'),failHealth ? previous : revision);
  const commands = readFileSync(log,'utf8');
  assert.match(commands,/load/);
  assert.match(commands,/--pull never/);
  if (failHealth) {
    assert.match(commands,/tag sha256:previous ak_b_web-frontend:latest/);
    assert.match(commands,/previous-compose.yaml/);
  }
});
