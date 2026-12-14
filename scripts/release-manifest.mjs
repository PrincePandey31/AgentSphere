import { execFileSync } from 'node:child_process';
const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trimEnd();
const commit = git('rev-parse','HEAD');
const dirty = git('status','--porcelain');
if (dirty) throw new Error('Commit or stash changes before recording a release.');
const files = git('ls-tree','-r','--full-tree',commit).split('\n').filter(Boolean).map(line => {
  const [meta,path] = line.split('\t');
  const [mode,type,object] = meta.split(' ');
  return {path,mode,type,object};
});
console.log(JSON.stringify({project:'AgentSphere',commit,tree:git('rev-parse','HEAD^{tree}'),files},null,2));
